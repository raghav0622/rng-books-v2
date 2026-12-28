import { tokens } from "@/core/theme/theme";
import { Close } from "@mui/icons-material";
import type { IconButtonProps } from "@mui/material";
import { IconButton } from "./buttons";
import { Tip } from "./Tip";

/** The × of a window, the same everywhere: in line with the title, or `inRow` where the window has a head of its own. */
export function CloseButton({ inRow, tip = "Close", sx, ...props }: Omit<IconButtonProps, "children"> & { inRow?: boolean; tip?: string }) {
  return (
    <Tip title={tip}>
      <IconButton
        aria-label="Close"
        {...props}
        sx={[
          { width: 34, height: 34, flexShrink: 0, bgcolor: tokens.soft, "& svg": { fontSize: 19 }, "&:hover": { bgcolor: tokens.softOver, color: "text.primary" } },
          !inRow && { position: "absolute", zIndex: 1, top: { xs: 13, sm: 14 }, right: { xs: 10, sm: 16 } },
          ...(Array.isArray(sx) ? sx : [sx]),
        ]}
      >
        <Close />
      </IconButton>
    </Tip>
  );
}
