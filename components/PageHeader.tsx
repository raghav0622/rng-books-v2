"use client";

import { HeaderTitleContext } from "@/core/layout/headerTitle";
import { Box, Stack, Typography } from "@mui/material";
import { ReactNode, useContext, useEffect } from "react";

/**
 * Compact page title row. Actions sit on the right on wide screens and wrap
 * under the title on phones, so a page never spends more than one row on it.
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

  useEffect(() => {
    if (!setHeaderTitle) return;
    setHeaderTitle({ title, eyebrow, subtitle });
  });
  useEffect(() => {
    return () => setHeaderTitle?.(null);
  }, [setHeaderTitle]);

  if (inTopBar && !actions) {
    // On desktop the title lives in the top bar; phones keep it here.
    return <Box sx={{ display: { md: "none" } }}>{renderBody()}</Box>;
  }
  return renderBody();

  function renderBody() {
  return (
    <Stack
      direction={{ xs: "column", sm: "row" }}
      alignItems={{ xs: "stretch", sm: "flex-end" }}
      justifyContent="space-between"
      gap={{ xs: 1.25, sm: 2 }}
      sx={{ mb: { xs: 1, md: 2 } }}
    >
      <Box sx={{ minWidth: 0, display: inTopBar ? { md: "none" } : undefined }}>
        {eyebrow ? (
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
          spacing={1}
          alignItems="center"
          sx={{
            flexShrink: 0,
            ml: { sm: "auto" },
            overflowX: "auto",
            scrollbarWidth: "none",
            "&::-webkit-scrollbar": { display: "none" },
            "& > *": { flexShrink: 0 },
          }}
        >
          {actions}
        </Stack>
      ) : null}
    </Stack>
  );
  }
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
