export const unimplemented = "";
// "use client";

// import { Typography } from "@mui/material";
// import Grid from "@mui/material/Unstable_Grid2"; // Grid version 2

// import { currency } from "@/schema-utils";
// import React from "react";
// import { WatchBookOrGroup, createWatch } from "../_common";
// import { useCompanyFYCtx } from "../comapny-fy";
// import { useCapitalData } from "./_api_capital";

// const TransactionTable: React.FC<{
//   debitTransactions: WatchBookOrGroup[];
//   creditTransactions: WatchBookOrGroup[];
// }> = ({ debitTransactions, creditTransactions }) => {
//   const { backForward, carryForward } = useCapitalData();

//   const isCreditEntry = backForward > 0;
//   const drCount = -debitTransactions.length;
//   const crCount = creditTransactions.length + 1;
//   const minCount = drCount > crCount ? drCount : crCount;
//   const crTotal = creditTransactions.reduce(
//     (prev, elem) => elem.balance + prev,
//     0
//   );

//   const drTotal = debitTransactions.reduce(
//     (prev, elem) => elem.balance + prev,
//     -carryForward
//   );
//   return (
//     <div>
//       <Grid container sx={{ p: 4 }} spacing={4}>
//         <Grid xs={6}>
//           <div>
//             <Grid container spacing={2}>
//               <Grid xs={12} sx={{ borderBottom: 1 }}>
//                 <Typography variant="body1" fontWeight={800}>
//                   DR
//                 </Typography>
//               </Grid>
//               {isCreditEntry ? (
//                 <>
//                   <Grid xs={8}>
//                     <Typography variant="body2" fontWeight={800}>
//                       Capital Account
//                     </Typography>
//                   </Grid>
//                   <Grid xs={4}>
//                     <Typography
//                       variant="body2"
//                       textAlign={"right"}
//                       fontWeight={800}
//                     >
//                       {currency(carryForward)}
//                     </Typography>
//                   </Grid>
//                 </>
//               ) : null}
//               {debitTransactions.map((w) => (
//                 <React.Fragment key={w.id}>
//                   <Grid xs={8}>
//                     <Typography variant="body2">{w.name}</Typography>
//                   </Grid>
//                   <Grid xs={4}>
//                     <Typography variant="body2" textAlign={"right"}>
//                       {currency(w.balance)}
//                     </Typography>
//                   </Grid>
//                 </React.Fragment>
//               ))}
//               {drCount < crCount
//                 ? //@ts-expect-error
//                   Array.apply(null, { length: minCount + drCount - 1 })
//                     .map(Number.call, Number)
//                     .map((i) => {
//                       return (
//                         <React.Fragment key={"empty-dr-capital" + i}>
//                           <Grid xs={12}>
//                             <Typography variant="body2">&nbsp;</Typography>
//                           </Grid>
//                         </React.Fragment>
//                       );
//                     })
//                 : null}

//               <Grid xs={8}>
//                 <Typography variant="body2">Total</Typography>
//               </Grid>
//               <Grid xs={4}>
//                 <Typography variant="body2" textAlign={"right"}>
//                   {currency(drTotal)}
//                 </Typography>
//               </Grid>
//             </Grid>
//           </div>
//         </Grid>
//         <Grid xs={6}>
//           <div>
//             <Grid container spacing={2}>
//               <Grid xs={12} sx={{ borderBottom: 1 }}>
//                 <Typography variant="body1" fontWeight={800}>
//                   CR
//                 </Typography>
//               </Grid>

//               {creditTransactions.map((w) => (
//                 <React.Fragment key={w.id}>
//                   <Grid xs={8}>
//                     <Typography variant="body2">{w.name}</Typography>
//                   </Grid>
//                   <Grid xs={4}>
//                     <Typography variant="body2" textAlign={"right"}>
//                       {currency(w.balance)}
//                     </Typography>
//                   </Grid>
//                 </React.Fragment>
//               ))}
//               <Grid xs={12}>
//                 <Typography variant="body2" fontWeight={800}>
//                   &nbsp;
//                 </Typography>
//               </Grid>
//               <Grid xs={8}>
//                 <Typography variant="body2" fontWeight={800}>
//                   Total
//                 </Typography>
//               </Grid>
//               <Grid xs={4}>
//                 <Typography
//                   variant="body2"
//                   textAlign={"right"}
//                   fontWeight={800}
//                 >
//                   {currency(crTotal)}
//                 </Typography>
//               </Grid>
//             </Grid>
//           </div>
//         </Grid>
//       </Grid>
//     </div>
//   );
// };

// export const BalanceSheetTable = () => {
//   const { booksWithoutGroup, groupsWithoutGroup } = useCompanyFYCtx();

//   const books = booksWithoutGroup.filter((b) => !b.capital);
//   const groups = groupsWithoutGroup.filter((b) => !b.capital);
//   const watch = [
//     ...books.map((b) => {
//       return b.type === "Ledger"
//         ? createWatch({ ...b, balance: -b.balance })
//         : createWatch(b);
//     }),
//     ...groups.map((b) => createWatch(b)),
//   ];

//   console.log(watch);
//   const creditTransactions = watch.filter((w) => w.balance > 0);
//   const debitTransactions = watch.filter((w) => w.balance < 0);

//   return (
//     <TransactionTable
//       debitTransactions={debitTransactions}
//       creditTransactions={creditTransactions}
//     />
//   );
// };
