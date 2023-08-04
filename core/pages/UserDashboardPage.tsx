"use client";
import { useCompanyList, useCurrentUserStrict } from "@/core/api";
import { CompanyCard, useCreateCompanyModal } from "@/core/components";
import DasboardContent from "@/layout/DashboardContent";
import DashboardLayout from "@/layout/DashboardLayout";
import SidebarButton from "@/layout/SidebarButton";
import {
  Avatar,
  Container,
  Divider,
  List,
  ListItem,
  ListItemIcon,
  ListItemText,
  Stack,
} from "@mui/material";

export default function UserDashboardPage() {
  const user = useCurrentUserStrict();
  const { open: openCreateCompanyModal, content: createCompanyModalContent } =
    useCreateCompanyModal();

  const compaines = useCompanyList();

  return (
    <DashboardLayout>
      <DasboardContent
        sidebar={
          <>
            <List disablePadding>
              <ListItem>
                <ListItemIcon>
                  <Avatar
                    src={user.photoUrl || undefined}
                    sx={{ bgcolor: "primary.light" }}
                    placeholder={user.name[0]}
                  />
                </ListItemIcon>
                <ListItemText
                  primary={user.name}
                  primaryTypographyProps={{ noWrap: true }}
                  secondary={user.email}
                  secondaryTypographyProps={{ noWrap: true }}
                />
              </ListItem>
              <Divider flexItem />
              <SidebarButton
                title="Create Company"
                onClick={openCreateCompanyModal}
                shortcut={"shift + n"}
              />
            </List>

            {createCompanyModalContent}
          </>
        }
      >
        <Container maxWidth="xl" sx={{ my: 2 }}>
          {compaines.length > 0 ? (
            <Stack spacing={2}>
              {compaines.map((c) => (
                <CompanyCard company={c} key={"company-" + c.id} />
              ))}
            </Stack>
          ) : null}
        </Container>
      </DasboardContent>
    </DashboardLayout>
  );
}
