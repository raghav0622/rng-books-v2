"use client";

import { useKeyboard } from "@/core/keyboard/keyboardContext";
import { HeaderTitleContext } from "@/core/layout/headerTitle";
import { NewEntryButton } from "@/core/voucher/components/NewEntryButton";
import { Box, Stack, Typography } from "@mui/material";
import { ReactNode, useContext, useEffect } from "react";

/**
 * Compact page title row with "New entry" on its right. On phones the page's
 * other actions sit under it; on wide screens the title and "New entry" are in
 * the top bar, so only those actions are left here.
 */
export function PageHeader({
  title,
  subtitle,
  actions,
  eyebrow,
}: {
  title: ReactNode;
  subtitle?: ReactNode;
  actions?: ReactNode;
  eyebrow?: ReactNode;
}) {
  const setHeaderTitle = useContext(HeaderTitleContext);
  const inTopBar = !!setHeaderTitle;
  // In a year the phone's top bar already says which year it is.
  const inYear = !!useKeyboard();
  const wide = inTopBar ? { md: "none" } : undefined;

  useEffect(() => {
    if (!setHeaderTitle) return;
    setHeaderTitle({ title, eyebrow, subtitle });
  });
  useEffect(() => {
    return () => setHeaderTitle?.(null);
  }, [setHeaderTitle]);

  return (
    <Stack
      direction="row"
      alignItems="center"
      sx={{
        display: { xs: "flex", md: inTopBar && !actions ? "none" : "flex" },
        flexWrap: { xs: "wrap", sm: "nowrap" },
        columnGap: 1,
        rowGap: 1,
        mb: { xs: 1, md: 2 },
      }}
    >
      <Box sx={{ minWidth: 0, flex: "1 1 0", display: wide }}>
        {eyebrow && !inYear ? (
          <Typography
            sx={{
              fontSize: 11,
              fontWeight: 700,
              letterSpacing: 1.2,
              textTransform: "uppercase",
              color: "primary.main",
              mb: 0.25,
            }}
          >
            {eyebrow}
          </Typography>
        ) : null}
        <Typography
          component="h1"
          sx={{
            fontWeight: 800,
            letterSpacing: -0.6,
            lineHeight: 1.15,
            fontSize: { xs: "1.35rem", md: "1.6rem" },
          }}
        >
          {title}
        </Typography>
        {subtitle ? (
          <Typography variant="body2" color="text.secondary" sx={{ mt: 0.25, display: { xs: "none", sm: "block" } }}>
            {subtitle}
          </Typography>
        ) : null}
      </Box>
      {actions ? (
        <Stack
          direction="row"
          alignItems="center"
          sx={{
            gap: { xs: 0.5, sm: 1 },
            // Beside the title, unless "New entry" has that place.
            order: { xs: inYear ? 1 : 0, sm: 0 },
            width: { xs: inYear ? "100%" : "auto", sm: "auto" },
            flexShrink: 0,
            ml: { sm: "auto" },
            overflowX: "auto",
            scrollbarWidth: "none",
            "&::-webkit-scrollbar": { display: "none" },
            "& > *": { flexShrink: 0 },
            // So three of them fit on a small phone.
            "& .MuiButton-root": { px: { xs: 1, sm: 1.25 } },
          }}
        >
          {actions}
        </Stack>
      ) : null}
      <NewEntryButton sx={{ display: wide }} />
    </Stack>
  );
}

export function EmptyState({
  icon,
  title,
  children,
  action,
}: {
  icon?: ReactNode;
  title: ReactNode;
  children?: ReactNode;
  action?: ReactNode;
}) {
  return (
    <Stack
      alignItems="center"
      spacing={1}
      sx={{
        border: "1px dashed",
        borderColor: "divider",
        borderRadius: 4,
        bgcolor: "background.paper",
        px: 3,
        py: { xs: 4, md: 5 },
        textAlign: "center",
      }}
    >
      {icon ? (
        <Box
          sx={{
            width: 52,
            height: 52,
            borderRadius: 3.5,
            display: "grid",
            placeItems: "center",
            bgcolor: "action.selected",
            color: "primary.main",
            mb: 0.5,
            "& svg": { fontSize: 26 },
          }}
        >
          {icon}
        </Box>
      ) : null}
      <Typography variant="h6">{title}</Typography>
      {children ? (
        <Typography color="text.secondary" variant="body2" sx={{ maxWidth: 420 }}>
          {children}
        </Typography>
      ) : null}
      {action ? <Box sx={{ pt: 1 }}>{action}</Box> : null}
    </Stack>
  );
}
