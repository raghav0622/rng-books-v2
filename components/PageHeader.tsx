"use client";

import { HeaderTitleContext } from "@/core/layout/headerTitle";
import { Box, Stack, Typography } from "@/components/ui";
import { ReactNode, useContext, useEffect } from "react";
import { tokens } from "@/core/theme/theme";
import { Monogram } from "./Monogram";

/**
 * Names the page in the top bar. What can be done on the page stands at its
 * head; on phones that row is swiped where it does not fit.
 */
export function PageHeader({ title, subtitle, actions }: { title: ReactNode; subtitle?: ReactNode; actions?: ReactNode }) {
  const setHeaderTitle = useContext(HeaderTitleContext);

  useEffect(() => {
    setHeaderTitle?.({ title, subtitle });
  });
  useEffect(() => {
    return () => setHeaderTitle?.(null);
  }, [setHeaderTitle]);

  if (!actions) return null;
  return (
    <Stack
      direction="row"
      alignItems="center"
      sx={{
        gap: { xs: 0.5, sm: 1 },
        mb: 1.25,
        overflowX: "auto",
        scrollbarWidth: "none",
        "&::-webkit-scrollbar": { display: "none" },
        "& > *": { flexShrink: 0 },
        // So three of them fit on a small phone.
        "& .MuiButton-root": { px: { xs: 1.25, sm: 1.5 } },
      }}
    >
      {actions}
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
        borderRadius: "22px",
        bgcolor: tokens.soft,
        px: 3,
        py: { xs: 4, md: 5 },
        textAlign: "center",
      }}
    >
      {icon ? (
        <Monogram size={56} sx={{ mb: 0.5, bgcolor: "#fff", borderRadius: "17px", "& svg": { fontSize: 28 } }}>
          {icon}
        </Monogram>
      ) : null}
      <Typography variant="h6">{title}</Typography>
      {children ? (
        <Typography color="text.secondary" variant="body2" sx={{ maxWidth: 420, textWrap: "balance" }}>
          {children}
        </Typography>
      ) : null}
      {action ? <Box sx={{ pt: 1 }}>{action}</Box> : null}
    </Stack>
  );
}
