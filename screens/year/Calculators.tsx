"use client";

import { usePhoneLayout } from "@/components/LongList";
import { Monogram } from "@/components/Monogram";
import { PageHeader } from "@/components/PageHeader";
import { Box, ButtonBase, Stack, Typography } from "@/components/ui";
import { useCopy } from "@/core/book/BookDetails";
import { masonry } from "@/core/book/masonry";
import { CalculatorDialog } from "@/core/calculators/CalculatorDialog";
import { CALCULATORS } from "@/core/calculators/list";
import { lastAnswers, PlaceContext } from "@/core/calculators/parts";
import { tokens } from "@/core/theme/theme";
import { Container, useMediaQuery } from "@mui/material";
import { useMemo, useState } from "react";

const GAP = 14;

/** Phones: a small card for each, with what it said last; one tap opens it from below. */
function Cards() {
  const [open, setOpen] = useState<string | null>(null);
  const last = lastAnswers();
  return (
    <>
      <Box sx={{ display: "grid", gridTemplateColumns: { xs: "repeat(2, minmax(0,1fr))", sm: "repeat(3, minmax(0,1fr))" }, gap: 1 }}>
        {CALCULATORS.map(({ id, name, hint, icon }) => (
          <ButtonBase key={id} onClick={() => setOpen(id)} sx={{ minHeight: 84, p: 1.25, gap: 0.75, flexDirection: "column", alignItems: "stretch", justifyContent: "space-between", textAlign: "left", border: `1px solid ${tokens.line}`, borderRadius: "10px", bgcolor: "background.paper", boxShadow: tokens.shadowSm }}>
            <Stack direction="row" alignItems="center" gap={1}>
              <Monogram size={30} sx={{ "& svg": { fontSize: 18 } }}>{icon}</Monogram>
              <Typography component="span" sx={{ fontSize: 14.5, fontWeight: 700, lineHeight: 1.2 }}>{name}</Typography>
            </Stack>
            {last[id] ? (
              <Typography component="span" noWrap sx={{ fontSize: 14, fontWeight: 600, fontVariantNumeric: "tabular-nums" }}>{last[id]}</Typography>
            ) : (
              <Typography component="span" noWrap sx={{ fontSize: 13, color: "text.secondary" }}>{hint}</Typography>
            )}
          </ButtonBase>
        ))}
      </Box>
      {open ? <CalculatorDialog id={open} onClose={() => setOpen(null)} /> : null}
    </>
  );
}

/** Wide screens: all of them open side by side, each ready to type in. */
function Grid() {
  const four = useMediaQuery("(min-width:1600px)", { noSsr: true });
  const three = useMediaQuery("(min-width:1240px)", { noSsr: true });
  const columns = four ? 4 : three ? 3 : 2;
  // Each stays in its column: a card that grows must not send the others about.
  const shared = useMemo(() => masonry(CALCULATORS, columns, (one) => one.height + GAP), [columns]);
  const { copy, snackbar } = useCopy();
  return (
    <Box sx={{ display: "grid", gridTemplateColumns: `repeat(${columns}, minmax(0,1fr))`, gap: `${GAP}px`, alignItems: "start" }}>
      {shared.map((cards, i) => (
        <Stack key={i} gap={`${GAP}px`}>
          {cards.map(({ id, name, icon, Part }) => (
            <PlaceContext.Provider key={id} value={{ id, name, icon, copy: (text, what) => void copy(text, what) }}>
              <Part />
            </PlaceContext.Provider>
          ))}
        </Stack>
      ))}
      {snackbar}
    </Box>
  );
}

export default function Calculators() {
  const phone = usePhoneLayout();
  return (
    <Container maxWidth="xl" sx={{ py: { xs: 1.25, md: 2.5 }, px: { xs: 1, sm: 2, md: 3 } }}>
      <PageHeader title="Calculators" />
      {phone ? <Cards /> : <Grid />}
    </Container>
  );
}
