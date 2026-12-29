import { checks, launched, type Service } from "./data";

const Screen = ({ src, alt }: { src: string; alt: string }) => (
  <img className="svc-shot" src={src} alt={alt} width={960} height={600} loading="lazy" draggable={false} />
);

/** What sits on each card: something real from the projects. */
export function Panel({ service }: { service: Service }) {
  return (
    <div className="svc-panel">
      <p className="svc-panel-title">{service.title}</p>
      {service.id === "design" ? (
        <>
          <Screen src="/images/services/design.webp" alt="DermaAI guided demo screen" />
          <p className="svc-panel-note">DermaAI, the guided demo</p>
        </>
      ) : null}
      {service.id === "audit" ? (
        <ul className="svc-checks">
          {checks.map((check) => (
            <li key={check.text}>
              <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true">
                <path d="M4 9.5 7.5 13 14 5.5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
              </svg>
              <span>
                {check.text}
                <small>{check.project}</small>
              </span>
            </li>
          ))}
        </ul>
      ) : null}
      {service.id === "build" ? (
        <>
          <Screen src="/images/services/build.webp" alt="CivicTrack water department board" />
          <p className="svc-panel-note">CivicTrack, a department board</p>
        </>
      ) : null}
      {service.id === "launch" ? (
        <>
          <div className="svc-browser">
            <p className="svc-address">{launched[1]!.address}</p>
            <Screen src="/images/services/launch.webp" alt="Icelog today view" />
          </div>
          <p className="svc-panel-note">Also live at {launched[0]!.address}</p>
        </>
      ) : null}
    </div>
  );
}
