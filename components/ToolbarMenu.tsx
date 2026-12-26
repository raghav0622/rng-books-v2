"use client";

import { MoreVert } from "@mui/icons-material";
import { ButtonBase, IconButton, IconButtonProps, Popover, Stack } from "@mui/material";
import { ReactNode, createContext, useContext, useState } from "react";

const InMenu = createContext(false);
/** True for a toolbar button that sits in a phone's ⋮ menu: it is then a row with its name. */
export const useInToolbarMenu = () => useContext(InMenu);

/** One row of that menu. What deletes goes last, whatever the toolbar's order. */
export function ToolbarRow({
  icon,
  label,
  danger,
  disabled,
  onClick,
}: {
  icon: ReactNode;
  label: ReactNode;
  danger?: boolean;
  disabled?: boolean;
  onClick?: () => unknown;
}) {
  return (
    <ButtonBase
      disabled={disabled}
      onClick={() => void onClick?.()}
      sx={{
        order: danger ? 1 : 0,
        minHeight: 46,
        px: 2,
        gap: 1.75,
        justifyContent: "flex-start",
        textAlign: "left",
        fontSize: 15,
        fontWeight: 500,
        color: danger ? "error.main" : "text.primary",
        "&.Mui-disabled": { opacity: 0.45 },
        "& svg": { fontSize: 20, color: danger ? "inherit" : "text.secondary" },
      }}
    >
      {icon}
      {label}
    </ButtonBase>
  );
}

/**
 * A toolbar's icon buttons behind one ⋮, for phones: there is no hover there to
 * tell what an icon does. The buttons stay mounted, as their dialogs are theirs;
 * `lazy` mounts them at the first press, for a list with a menu on every line.
 */
export function ToolbarMenu({ label, lazy, sx, children }: { label: string; lazy?: boolean; sx?: IconButtonProps["sx"]; children: ReactNode }) {
  const [anchor, setAnchor] = useState<HTMLElement | null>(null);
  const [used, setUsed] = useState(!lazy);
  // A locked book has no actions: then there is no ⋮ either.
  const [empty, setEmpty] = useState(false);
  return (
    <>
      <IconButton
        aria-label={label}
        aria-haspopup="menu"
        onClick={(event) => {
          setUsed(true);
          setAnchor(event.currentTarget);
        }}
        sx={[
          { display: empty ? "none" : undefined, width: 40, height: 40, flexShrink: 0, border: 1, borderColor: "divider", bgcolor: "#fff" },
          ...(Array.isArray(sx) ? sx : [sx]),
        ]}
      >
        <MoreVert fontSize="small" />
      </IconButton>
      {used ? (
      <Popover
        keepMounted
        open={!!anchor}
        anchorEl={anchor}
        onClose={() => setAnchor(null)}
        anchorOrigin={{ vertical: "bottom", horizontal: "right" }}
        transformOrigin={{ vertical: "top", horizontal: "right" }}
        slotProps={{ paper: { sx: { mt: 0.75, minWidth: 240, borderRadius: "14px", border: 1, borderColor: "divider" } } }}
      >
        <InMenu.Provider value={true}>
          <Stack
            ref={(list: HTMLDivElement | null) => {
              if (list) setEmpty(!list.childElementCount);
            }}
            sx={{ py: 0.75 }}
            onClick={() => setAnchor(null)}
          >
            {children}
          </Stack>
        </InMenu.Provider>
      </Popover>
      ) : null}
    </>
  );
}
