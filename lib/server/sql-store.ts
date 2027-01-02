import { randomUUID } from "node:crypto";
import { dayLabel, hourLabel } from "./labels";
import type { Count, Lead, Store, Visitor } from "./store";

export type Statement = [text: string, params?: unknown[]];

/** The little that the store needs from a database, so tests can run the same statements on PGlite. */
export interface Db {
  query(text: string, params?: unknown[]): Promise<Record<string, unknown>[]>;
  /** Runs the statements in one read committed transaction and returns the rows of each. */
  transaction(statements: Statement[]): Promise<Record<string, unknown>[][]>;
}

const LOCK = "select pg_advisory_xact_lock(hashtextextended($1::text, 0))";

// $1 cookie id, $2 address hash, $3 id for a new visitor, $4 city, $5 country, $6 now
const VISIT = `
with mine as (
  select id from site_visitors where id = $1::uuid
), near as (
  select id from site_visitors
  where address_hash = $2::text
    and last_seen > $6::timestamptz - interval '24 hours'
    and not exists (select 1 from mine)
  order by last_seen desc
  limit 1
), known as (
  select id from mine union all select id from near
), updated as (
  update site_visitors set last_seen = $6::timestamptz, address_hash = $2::text
  where id in (select id from known)
  returning id, first_seen, city, country
), created as (
  insert into site_visitors (id, address_hash, city, country, first_seen, last_seen)
  select $3::uuid, $2::text, $4::text, $5::text, $6::timestamptz, $6::timestamptz
  where not exists (select 1 from known)
  returning id, first_seen, city, country
), seen as (
  select * from updated union all select * from created
), hit as (
  insert into visits (visitor_id, hour)
  select id, date_trunc('hour', $6::timestamptz, 'Asia/Kolkata') from seen
  on conflict do nothing
)
select id, to_char(first_seen at time zone 'Asia/Kolkata', 'YYYY-MM-DD') as issued, city, country from seen`;

const TOTALS = `
select count(*)::int as total,
       (count(*) filter (
         where (first_seen at time zone 'Asia/Kolkata')::date = ($1::timestamptz at time zone 'Asia/Kolkata')::date
       ))::int as new_today
from site_visitors`;

const RETURNING = `
select count(*)::int as returning
from (
  select visitor_id from visits
  group by visitor_id
  having count(distinct (hour at time zone 'Asia/Kolkata')::date) > 1
) as came_back`;

const COUNTRIES = `
select country as name, count(*)::int as visitors from site_visitors
where country is not null
group by country order by visitors desc, name limit 8`;

const CITIES = `
select concat_ws(', ', city, country) as name, count(*)::int as visitors from site_visitors
where city is not null
group by city, country order by visitors desc, name limit 8`;

const DAILY = `
with today as (select ($1::timestamptz at time zone 'Asia/Kolkata')::date as day),
days as (
  select generate_series((day - 29)::timestamp, day::timestamp, interval '1 day') as day from today
)
select to_char(days.day, 'YYYY-MM-DD') as key, count(distinct v.visitor_id)::int as value
from days
left join visits v
  on v.hour > $1::timestamptz - interval '31 days'
 and (v.hour at time zone 'Asia/Kolkata')::date = days.day::date
group by days.day
order by days.day`;

const HOURLY = `
with this_hour as (select date_trunc('hour', $1::timestamptz at time zone 'Asia/Kolkata') as hour),
hours as (
  select generate_series(hour - interval '23 hours', hour, interval '1 hour') as hour from this_hour
)
select to_char(hours.hour, 'YYYY-MM-DD HH24') as key, count(v.visitor_id)::int as value
from hours
left join visits v
  on v.hour > $1::timestamptz - interval '26 hours'
 and date_trunc('hour', v.hour at time zone 'Asia/Kolkata') = hours.hour
group by hours.hour
order by hours.hour`;

const SAVE_MESSAGE = `
insert into intake_messages (id, name, email, needs, stage, timing, details, sender_hash, created_at)
select $1::uuid, $2::text, $3::text, $4::text, $5::text, $6::text, $7::text, $8::text, $9::timestamptz
where (
  select count(*) from intake_messages
  where sender_hash = $8::text and created_at > $9::timestamptz - interval '1 hour'
) < $10::int
returning id`;

const MESSAGES = `
select id, name, email, needs, stage, timing, details,
       to_char(created_at at time zone 'Asia/Kolkata', 'YYYY-MM-DD HH24:MI') as received
from intake_messages
order by created_at desc
limit $1::int`;

const FORGET_TRIES = "delete from admin_tries where address_hash = $1::text and tried_at <= $2::timestamptz";

const TAKE_TRY = `
insert into admin_tries (address_hash, tried_at)
select $1::text, $2::timestamptz
where (select count(*) from admin_tries where address_hash = $1::text) < $3::int
returning tried_at`;

export function sqlStore(db: Db): Store {
  return {
    async recordVisit({ cookieId, addressHash, city, country, now }) {
      // The lock makes parallel first visits from one address queue up and share one row.
      const [, rows] = await db.transaction([
        [LOCK, [addressHash]],
        [VISIT, [cookieId, addressHash, randomUUID(), city, country, now.toISOString()]],
      ]);
      const visitor = rows[0] as Visitor | undefined;
      if (!visitor) throw new Error("The visitor row was not returned");
      return visitor;
    },

    async stats(now) {
      const at = [now.toISOString()];
      const [totals, returning, countries, cities, daily, hourly] = await db.transaction([
        [TOTALS, at],
        [RETURNING],
        [COUNTRIES],
        [CITIES],
        [DAILY, at],
        [HOURLY, at],
      ]);
      return {
        total: Number(totals[0].total),
        newToday: Number(totals[0].new_today),
        returning: Number(returning[0].returning),
        countries: countries as Count[],
        cities: cities as Count[],
        daily: daily.map((row) => ({ label: dayLabel(String(row.key)), value: Number(row.value) })),
        hourly: hourly.map((row) => ({ label: hourLabel(String(row.key)), value: Number(row.value) })),
      };
    },

    async saveMessage(m, hourlyLimit, now) {
      const [, inserted] = await db.transaction([
        [LOCK, [m.senderHash]],
        [
          SAVE_MESSAGE,
          [m.id, m.name, m.email, m.needs, m.stage, m.timing, m.details, m.senderHash, now.toISOString(), hourlyLimit],
        ],
      ]);
      return inserted.length > 0 ? "saved" : "limited";
    },

    async messages(limit) {
      return (await db.query(MESSAGES, [limit])) as Lead[];
    },

    async takeAdminTry(addressHash, limit, windowMs, now) {
      const [, , taken] = await db.transaction([
        [LOCK, [addressHash]],
        [FORGET_TRIES, [addressHash, new Date(now.getTime() - windowMs).toISOString()]],
        [TAKE_TRY, [addressHash, now.toISOString(), limit]],
      ]);
      return taken.length > 0;
    },
  };
}
