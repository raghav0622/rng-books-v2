"use client";
import { IFSC_PATTERN, ifscHint, normalizeIfsc } from "@/core/utils/ifsc";

import { APIError } from "@/rng-resource";
import { SwapHoriz } from "@mui/icons-material";
import {
  Alert,
  Autocomplete,
  Button,
  DialogActions,
  DialogContent,
  DialogTitle,
  TextField,
} from "@mui/material";
import { CloseButton, Dialog, Stack, Typography } from "@/components/ui";
import { useRouter } from "@/core/navigation/useRouter";
import { useState } from "react";
import { ShortcutIconButton } from "@/components";
import { AccountBook } from "../account";
import { Group, useGroupsList } from "../group";
import { LedgerBook } from "../ledger";
import { useFYWatch } from "../state";
import { useConvertBook } from "./convertBook";

export function ConvertBookButton({
  book,
}: {
  book: AccountBook | LedgerBook;
}) {
  const fy = useFYWatch();
  const router = useRouter();
  const convert = useConvertBook();
  const { groups } = useGroupsList();
  const toAccount = book.recordType === "ledger-book";
  const choices = groups.filter((group) =>
    toAccount ? group.type === "Account" : group.type === "Ledger"
  );

  const [open, setOpen] = useState(false);
  const [group, setGroup] = useState<Group | null>(null);
  const [accountNumber, setAccountNumber] = useState("");
  const [ifscCode, setIfscCode] = useState("");
  const [error, setError] = useState<string | null>(null);

  const bank = !!group && toAccount;
  const ready = (!!group) && (!bank || !ifscCode || IFSC_PATTERN.test(ifscCode));

  const close = () => {
    setOpen(false);
    setGroup(null);
    setAccountNumber("");
    setIfscCode("");
    setError(null);
  };

  const apply = () => {
    if (!group) {
      return;
    }
    try {
      if (book.recordType === "ledger-book") {
        convert.toAccount(book, group.id, {
          accountNumber,
          ifscCode,
        });
        router.push("/company/" + fy.id + "/account/" + book.id);
      } else {
        convert.toLedger(book, group.id);
        router.push("/company/" + fy.id + "/ledger/" + book.id);
      }
      close();
    } catch (err) {
      setError(err instanceof APIError ? err.message : "Could not convert this book.");
    }
  };

  return (
    <>
      <ShortcutIconButton
        title={toAccount ? "Convert to account" : "Convert to ledger"}
        color="info"
        size="small"
        onClick={() => setOpen(true)}
      >
        <SwapHoriz fontSize="inherit" />
      </ShortcutIconButton>
      <Dialog open={open} onClose={close} fullWidth maxWidth="sm">
        <DialogTitle>
          {toAccount ? "Make this an account" : "Make this a ledger"}
          <CloseButton onClick={close} />
        </DialogTitle>
        <DialogContent>
          <Stack spacing={2} sx={{ pt: 1 }}>
            <Typography variant="body2" color="text.secondary">
              {book.name} keeps its entries, amounts, and debit or credit. It
              moves to the {toAccount ? "account" : "ledger"} list. This saves
              immediately.
            </Typography>
            {error ? <Alert severity="warning">{error}</Alert> : null}
            <Autocomplete
              options={choices}
              value={group}
              onChange={(_, value) => setGroup(value)}
              getOptionLabel={(option) => option.name}
              isOptionEqualToValue={(option, value) => option.id === value.id}
              renderInput={(params) => (
                <TextField {...params} label="Group" size="small" autoFocus />
              )}
            />
            {bank ? (
              <>
                <TextField
                  size="small"
                  label="Account number"
                  value={accountNumber}
                  onChange={(event) => setAccountNumber(event.target.value)}
                />
                <TextField
                  size="small"
                  label="IFSC code"
                  value={ifscCode}
                  onChange={(event) => setIfscCode(normalizeIfsc(event.target.value) as string)}
                  error={!!ifscCode && ifscCode.length >= 11 && !IFSC_PATTERN.test(ifscCode)}
                  helperText={ifscHint(ifscCode)}
                  inputProps={{ maxLength: 11 }}
                />
              </>
            ) : null}
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button variant="contained" disabled={!ready} onClick={apply}>
            Convert
          </Button>
        </DialogActions>
      </Dialog>
    </>
  );
}
