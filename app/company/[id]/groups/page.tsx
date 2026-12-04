"use client";

import { GroupToolbar, countBooks, isBuiltinGroupId, useFYWatch } from "@/core";
import { currency } from "@/schema-utils";
import {
  Chip,
  Container,
  Paper,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Typography,
} from "@mui/material";

export default function GroupsPage() {
  const fy = useFYWatch();
  const groups = [...fy.groups].sort((left, right) => {
    if (left.type !== right.type) {
      return left.type === "Account" ? -1 : 1;
    }
    if (isBuiltinGroupId(left.id) !== isBuiltinGroupId(right.id)) {
      return isBuiltinGroupId(left.id) ? -1 : 1;
    }
    return left.name.localeCompare(right.name);
  });

  const parentName = (parentId: string) => {
    const parent = fy.groups.find((group) => group.id === parentId);
    if (parent) {
      return parent.name;
    }
    return parentId ? parentId : "—";
  };

  return (
    <Container maxWidth="xl" sx={{ py: 4 }}>
      <Stack spacing={0.5} sx={{ mb: 3 }}>
        <Typography variant="h4">Groups</Typography>
        <Typography color="text.secondary">
          Balance Sheet and Capital A/c are built-in. Everything else you add
          under them is yours. Shift + G adds one.
        </Typography>
      </Stack>
      <TableContainer
        component={Paper}
        variant="outlined"
        sx={{ borderRadius: 2, borderColor: "divider" }}
      >
        <Table size="small">
          <TableHead>
            <TableRow>
              <TableCell>Name</TableCell>
              <TableCell>Statement</TableCell>
              <TableCell>Inside</TableCell>
              <TableCell>Books</TableCell>
              <TableCell align="right">Balance</TableCell>
              <TableCell align="right">Actions</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {groups.map((group) => {
              const books = countBooks(group);
              return (
                <TableRow key={group.id} hover>
                  <TableCell>
                    <Stack spacing={0.25}>
                      <Typography fontWeight={700}>{group.name}</Typography>
                      {group.description ? (
                        <Typography variant="body2" color="text.secondary">
                          {group.description}
                        </Typography>
                      ) : null}
                    </Stack>
                  </TableCell>
                  <TableCell>
                    {group.type === "Account" ? "Balance Sheet" : "Capital A/c"}
                  </TableCell>
                  <TableCell>{parentName(group.group)}</TableCell>
                  <TableCell>{books}</TableCell>
                  <TableCell
                    align="right"
                    sx={{
                      fontWeight: 700,
                      color: group.balance >= 0 ? "success.main" : "error.main",
                    }}
                  >
                    {currency(group.balance, true)}
                  </TableCell>
                  <TableCell align="right">
                    {fy.locked ? (
                      <Chip size="small" label="Locked" color="warning" />
                    ) : group.editable ? (
                      <GroupToolbar group={group} />
                    ) : (
                      <Chip size="small" label="Built-in" variant="outlined" />
                    )}
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </TableContainer>
    </Container>
  );
}
