import type { StatusPosterCopy, StatusPosterTemplate } from "@/lib/real-estate/funnels/status-poster";

const BLACK = "#05070c";
const NAVY = "#071833";
const ORANGE = "#f47b20";
const CREAM = "#f6f1e8";
const INK = "#101828";
const PAPER = "#ffffff";

export type LjpPosterInput = {
  template: StatusPosterTemplate;
  logo: string;
  photos: string[];
  portrait: string | null;
  copy: StatusPosterCopy;
  first: string;
  agency: string;
};

function personMark(photo: string | null) {
  if (photo) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img src={photo} alt="" width={88} height={88} style={{ width: 88, height: 88, borderRadius: 999, objectFit: "cover" }} />
    );
  }
  return (
    <div style={{ display: "flex", width: 88, height: 88, flexDirection: "column", alignItems: "center", justifyContent: "flex-end", overflow: "hidden", borderRadius: 999, background: "#e4e7ec" }}>
      <div style={{ width: 32, height: 32, borderRadius: 999, background: "#667085" }} />
      <div style={{ width: 62, height: 28, marginTop: 6, borderRadius: "31px 31px 0 0", background: "#667085" }} />
    </div>
  );
}

function agentRow(input: LjpPosterInput, nameColor: string, agencyColor: string) {
  return (
    <div style={{ display: "flex", alignItems: "center" }}>
      {personMark(input.portrait)}
      <div style={{ display: "flex", flexDirection: "column", marginLeft: 22, width: 760 }}>
        <div style={{ display: "flex", color: nameColor, fontSize: 32, fontWeight: 700 }}>{`Message ${input.first}`}</div>
        {input.agency ? <div style={{ display: "flex", marginTop: 4, color: agencyColor, fontSize: 24, fontWeight: 700 }}>{input.agency}</div> : null}
      </div>
    </div>
  );
}

function badge(text: string) {
  return (
    <div style={{ display: "flex", alignSelf: "flex-start", padding: "12px 22px", borderRadius: 8, background: ORANGE, color: PAPER, fontSize: 24, fontWeight: 700, letterSpacing: 1.5, textTransform: "uppercase" }}>
      {text}
    </div>
  );
}

function logoBar(logo: string, height: number, logoWidth: number, logoHeight: number, align: "center" | "flex-start" = "center") {
  return (
    <div style={{ display: "flex", height, alignItems: "center", justifyContent: align, background: "#000000", padding: align === "center" ? "16px 80px" : "16px 64px" }}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={logo} alt="" width={logoWidth} height={logoHeight} style={{ width: logoWidth, height: logoHeight, objectFit: "contain" }} />
    </div>
  );
}

function frame(src: string, width: number, height: number, radius = 0) {
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={src} alt="" width={width} height={height} style={{ width, height, objectFit: "cover", borderRadius: radius }} />
  );
}

function shots(photos: string[], width: number, height: number, radius = 0) {
  if (photos.length === 0) {
    return <div style={{ display: "flex", width, height, borderRadius: radius, background: NAVY }} />;
  }
  if (photos.length === 1) return frame(photos[0], width, height, radius);
  const gap = 12;
  const hero = Math.round(height * 0.66);
  const thumb = height - hero - gap;
  if (photos.length === 2) {
    return (
      <div style={{ display: "flex", flexDirection: "column", width, height }}>
        {frame(photos[0], width, hero, radius)}
        <div style={{ display: "flex", width, height: thumb, marginTop: gap }}>{frame(photos[1], width, thumb, radius)}</div>
      </div>
    );
  }
  const half = Math.floor((width - gap) / 2);
  return (
    <div style={{ display: "flex", flexDirection: "column", width, height }}>
      {frame(photos[0], width, hero, radius)}
      <div style={{ display: "flex", width, height: thumb, marginTop: gap }}>
        <div style={{ display: "flex", marginRight: gap }}>{frame(photos[1], half, thumb, radius)}</div>
        {frame(photos[2], width - half - gap, thumb, radius)}
      </div>
    </div>
  );
}

function nightDesk(input: LjpPosterInput) {
  const title = input.copy.headline.length > 42 ? 52 : 64;
  return (
    <div style={{ width: 1080, height: 1920, display: "flex", flexDirection: "column", background: BLACK, color: PAPER, fontFamily: "sans-serif" }}>
      {logoBar(input.logo, 220, 720, 168)}
      <div style={{ display: "flex", width: 1080, height: 900 }}>{shots(input.photos, 1080, 900)}</div>
      <div style={{ display: "flex", flexDirection: "column", flexGrow: 1, background: NAVY, padding: "36px 64px 24px" }}>
        {badge(input.copy.kicker)}
        <div style={{ display: "flex", width: 952, marginTop: 20, fontSize: title, fontWeight: 700, lineHeight: 1.05, letterSpacing: -1 }}>{input.copy.headline}</div>
        {input.copy.summary ? <div style={{ display: "flex", width: 952, marginTop: 14, color: "#d5deee", fontSize: 28, lineHeight: 1.35 }}>{input.copy.summary}</div> : null}
        {input.copy.price ? <div style={{ display: "flex", width: 952, marginTop: 18, paddingBottom: 10, borderBottom: "4px solid #f47b20", fontSize: 46, fontWeight: 700 }}>{input.copy.price}</div> : null}
        {input.copy.facts ? <div style={{ display: "flex", width: 952, marginTop: 14, fontSize: 26 }}>{input.copy.facts}</div> : null}
      </div>
      <div style={{ display: "flex", height: 168, alignItems: "center", background: "#000000", padding: "0 56px" }}>{agentRow(input, PAPER, ORANGE)}</div>
    </div>
  );
}

function billboard(input: LjpPosterInput) {
  const title = input.copy.headline.length > 42 ? 52 : 64;
  const extras = input.photos.slice(1, 3);
  return (
    <div style={{ width: 1080, height: 1920, display: "flex", position: "relative", background: BLACK, color: PAPER, fontFamily: "sans-serif" }}>
      {input.photos[0] ? (
        <div style={{ position: "absolute", top: 0, left: 0, width: 1080, height: 1920, display: "flex" }}>{frame(input.photos[0], 1080, 1920)}</div>
      ) : null}
      {extras.length > 0 ? (
        <div style={{ position: "absolute", top: 280, right: 48, display: "flex", flexDirection: "column" }}>
          {extras.map((src, index) => (
            <div key={src} style={{ display: "flex", padding: 4, background: PAPER, marginTop: index === 0 ? 0 : 16 }}>
              {frame(src, 220, 160)}
            </div>
          ))}
        </div>
      ) : null}
      <div style={{ display: "flex", flexDirection: "column", justifyContent: "space-between", width: 1080, height: 1920, padding: "48px 64px 64px", background: "linear-gradient(180deg, rgba(0,0,0,0.82) 0%, rgba(0,0,0,0.05) 30%, rgba(0,0,0,0.12) 52%, rgba(5,7,12,0.94) 100%)" }}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={input.logo} alt="" width={520} height={124} style={{ width: 520, height: 124, objectFit: "contain" }} />
        <div style={{ display: "flex", flexDirection: "column" }}>
          {badge(input.copy.kicker)}
          <div style={{ display: "flex", width: 952, marginTop: 18, fontSize: title, fontWeight: 700, lineHeight: 1.05, letterSpacing: -1 }}>{input.copy.headline}</div>
          {input.copy.summary ? <div style={{ display: "flex", width: 952, marginTop: 14, color: "#f4f0e8", fontSize: 28, lineHeight: 1.35 }}>{input.copy.summary}</div> : null}
          {input.copy.price ? <div style={{ display: "flex", width: 952, marginTop: 16, fontSize: 48, fontWeight: 700 }}>{input.copy.price}</div> : null}
          <div style={{ display: "flex", marginTop: 28 }}>{agentRow(input, PAPER, ORANGE)}</div>
        </div>
      </div>
    </div>
  );
}

function roofLine(input: LjpPosterInput) {
  const title = input.copy.headline.length > 42 ? 48 : 60;
  return (
    <div style={{ width: 1080, height: 1920, display: "flex", flexDirection: "column", background: PAPER, color: INK, fontFamily: "sans-serif" }}>
      <div style={{ display: "flex", height: 28, background: ORANGE }} />
      {logoBar(input.logo, 210, 680, 156)}
      <div style={{ display: "flex", width: 1080, height: 760, paddingLeft: 40, paddingRight: 40, background: PAPER }}>{shots(input.photos, 1000, 760, 8)}</div>
      <div style={{ display: "flex", flexDirection: "column", flexGrow: 1, padding: "36px 64px 48px" }}>
        {badge(input.copy.kicker)}
        <div style={{ display: "flex", width: 952, marginTop: 18, color: INK, fontSize: title, fontWeight: 700, lineHeight: 1.05, letterSpacing: -1 }}>{input.copy.headline}</div>
        {input.copy.summary ? <div style={{ display: "flex", width: 952, marginTop: 14, color: "#344054", fontSize: 28, lineHeight: 1.35 }}>{input.copy.summary}</div> : null}
        {input.copy.price ? <div style={{ display: "flex", width: 952, marginTop: 18, paddingBottom: 10, borderBottom: "4px solid #f47b20", color: "#c2410c", fontSize: 46, fontWeight: 700 }}>{input.copy.price}</div> : null}
        {input.copy.facts ? <div style={{ display: "flex", width: 952, marginTop: 14, color: "#344054", fontSize: 26 }}>{input.copy.facts}</div> : null}
        <div style={{ display: "flex", flexGrow: 1 }} />
        {agentRow(input, INK, ORANGE)}
      </div>
    </div>
  );
}

function priceFirst(input: LjpPosterInput) {
  const title = input.copy.headline.length > 42 ? 48 : 58;
  return (
    <div style={{ width: 1080, height: 1920, display: "flex", flexDirection: "column", background: BLACK, color: PAPER, fontFamily: "sans-serif" }}>
      {logoBar(input.logo, 180, 460, 110, "flex-start")}
      <div style={{ display: "flex", flexDirection: "column", padding: "8px 64px 28px" }}>
        <div style={{ display: "flex", color: PAPER, fontSize: 22, fontWeight: 700, letterSpacing: 2, textTransform: "uppercase" }}>{input.copy.kicker}</div>
        {input.copy.price ? <div style={{ display: "flex", marginTop: 8, color: ORANGE, fontSize: 72, fontWeight: 700, letterSpacing: -1 }}>{input.copy.price}</div> : null}
      </div>
      <div style={{ display: "flex", width: 1080, height: 720 }}>{shots(input.photos, 1080, 720)}</div>
      <div style={{ display: "flex", flexDirection: "column", flexGrow: 1, padding: "36px 64px 48px" }}>
        <div style={{ display: "flex", width: 952, fontSize: title, fontWeight: 700, lineHeight: 1.05, letterSpacing: -1 }}>{input.copy.headline}</div>
        {input.copy.summary ? <div style={{ display: "flex", width: 952, marginTop: 14, color: "#d5deee", fontSize: 28, lineHeight: 1.35 }}>{input.copy.summary}</div> : null}
        {input.copy.facts ? (
          <div style={{ display: "flex", alignSelf: "flex-start", marginTop: 18, padding: "10px 18px", border: "2px solid rgba(255,255,255,0.28)", borderRadius: 8, fontSize: 24 }}>{input.copy.facts}</div>
        ) : null}
        <div style={{ display: "flex", flexGrow: 1 }} />
        {agentRow(input, PAPER, ORANGE)}
      </div>
    </div>
  );
}

function estateCard(input: LjpPosterInput) {
  const title = input.copy.headline.length > 42 ? 48 : 60;
  const facts = [input.copy.kicker, input.copy.facts].filter(Boolean).join("  ·  ");
  return (
    <div style={{ width: 1080, height: 1920, display: "flex", flexDirection: "column", background: CREAM, color: "#1c1915", fontFamily: "sans-serif" }}>
      {logoBar(input.logo, 210, 640, 148)}
      <div style={{ display: "flex", height: 28, alignItems: "center", background: CREAM, padding: "0 72px" }}>
        <div style={{ display: "flex", width: 936, height: 4, background: ORANGE }} />
      </div>
      <div style={{ display: "flex", width: 1080, height: 740, background: CREAM }}>{shots(input.photos, 1080, 740)}</div>
      <div style={{ display: "flex", flexDirection: "column", flexGrow: 1, padding: "32px 64px 28px" }}>
        <div style={{ display: "flex", width: 952, color: "#1c1915", fontSize: title, fontWeight: 700, lineHeight: 1.05, letterSpacing: -1 }}>{input.copy.headline}</div>
        {input.copy.summary ? <div style={{ display: "flex", width: 952, marginTop: 14, color: "#5c5348", fontSize: 28, lineHeight: 1.35 }}>{input.copy.summary}</div> : null}
        {input.copy.price ? <div style={{ display: "flex", width: 952, marginTop: 16, color: "#1c1915", fontSize: 46, fontWeight: 700 }}>{input.copy.price}</div> : null}
        {facts ? <div style={{ display: "flex", width: 952, marginTop: 12, color: "#5c5348", fontSize: 26 }}>{facts}</div> : null}
      </div>
      <div style={{ display: "flex", height: 176, alignItems: "center", background: NAVY, padding: "0 56px" }}>{agentRow(input, PAPER, ORANGE)}</div>
    </div>
  );
}

export function landlordsJunctionPoster(input: LjpPosterInput) {
  if (input.template === "bill") return billboard(input);
  if (input.template === "roof") return roofLine(input);
  if (input.template === "price") return priceFirst(input);
  if (input.template === "estate") return estateCard(input);
  return nightDesk(input);
}
