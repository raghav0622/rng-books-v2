/** How high the top bar is, in px. */
export const HEADER_HEIGHT = { phone: 56, wide: 64 } as const;
/** The menu at the side of a computer. */
export const SIDEBAR_WIDTH = 216;

/** A page takes the whole screen up to this; on wider ones it stands in the middle. */
const PAGE_WIDTH = 1760;
const EDGE = { xs: 8, sm: 16, md: 20 } as const;
/** The room of a page: its width, and the edge at both sides. */
export const room = { width: "100%", maxWidth: PAGE_WIDTH, mx: "auto", px: { xs: `${EDGE.xs}px`, sm: `${EDGE.sm}px`, md: `${EDGE.md}px` } } as const;
/** The same with the little space above and below that every page has. */
export const pageRoom = { ...room, py: { xs: 0.75, md: 1 } } as const;
/** The edge of a bar that goes from side to side, while its content stands in line with the page. */
export const barEdge = `max(${EDGE.md}px, calc((100% - ${PAGE_WIDTH}px) / 2 + ${EDGE.md}px))`;
