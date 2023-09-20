import dayjs from "dayjs";

import { ZodError, z } from "zod";
import { APIError } from "./rng-resource";

export type UseModalForm = {
  open: () => void;
  content: React.ReactNode;
};

export type OnSubmitResult = {
  errors:
    | false
    | Array<{
        message: string;
        path?: string;
      }>;
};

// export const successNotification = (message: string) =>
//   notifications.show({
//     autoClose: 2000,
//     title: `Success!`,
//     message,
//     color: "teal",
//   });

export const logicalRender = (
  logic: boolean,
  content: React.ReactNode
): React.ReactNode => {
  return logic ? content : null;
};

export async function APIFormErrorHandler(fn: () => Promise<OnSubmitResult>) {
  try {
    const result = await fn();

    return result;
  } catch (err) {
    if (err instanceof APIError) {
      return {
        errors: [
          {
            message: err.message,
            path: err.name,
          },
        ],
      };
    } else {
      return {
        errors: [
          {
            // @ts-expect-error error unknown
            message: err.message,
          },
        ],
      };
    }
  }
}

export async function APIErrorNotification(fn: () => Promise<void>) {
  try {
    await fn();
  } catch (err) {
    if (err instanceof APIError) {
      // notifications.show({
      //   autoClose: 3000,
      //   title: `Error!`,
      //   message: err.message,
      //   color: "red",
      // });
    } else if (err instanceof ZodError) {
    } else {
      // notifications.show({
      //   autoClose: 3000,
      //   title: `Error!`,
      //   //@ts-expect-error unknow
      //   message: err?.message || "please check console",
      //   color: "red",
      // });
    }
  }
}

export function cleanEmpty<T extends Record<string, any>>(o: T) {
  const obj = { ...o };
  Object.keys(obj).forEach((key) => {
    if (obj[key] === undefined) {
      //@ts-expect-error
      obj[key] = null;
    }
  });

  return obj as T;
}

export const string = z.string().min(1);

export const optionalString = string
  .nullable()
  .optional()
  .or(z.literal("").transform((t) => undefined))
  .or(z.literal(undefined));

export const date = z.date();
export const boolean = z.boolean();
export const number = z.preprocess(
  (args) => (args === "" ? undefined : args),
  z.coerce.number()
);
export const numberPositive = z.preprocess(
  (args) => (args === "" ? undefined : args),
  z.coerce.number().positive()
);
export const transactionType = z.enum(["CR", "DR"]);
export const optionaltransactionType = z
  .enum(["CR", "DR"])
  .optional()
  .or(z.literal("").transform((t) => undefined));
export const optionalNumber = z.coerce
  .number()
  .optional()
  .or(z.literal("").transform((t) => undefined));
export const email = z
  .string()
  .email()
  .transform((str) => str.toLowerCase().trim());

export const password = z
  .string()
  .min(10)
  .max(100)
  .transform((str) => str.trim());

export const Signup = z.object({
  name: string,
  email,
  password,
});

export const Login = z.object({
  email,
  password: z.string(),
});

export const ForgotPassword = z.object({
  email,
});

export const ResetPassword = z
  .object({
    password: password,
    passwordConfirmation: password,
    token: z.string(),
  })
  .refine((data) => data.password === data.passwordConfirmation, {
    message: "Passwords don't match",
    path: ["passwordConfirmation"], // set the path of the error
  });

export const ChangePassword = z.object({
  currentPassword: z.string(),
  newPassword: password,
});

export const TransactionType = ["CR", "DR"] as const;
export const TransactionLinkType = [
  "account-to-account",
  "account-to-ledger",
  "no-link",
] as const;

export const FinancialYearSchema = z.object({
  name: string,
  start: date,
  end: date,
  locked: boolean,
  previous: optionalString,
});

export type FinancialYear = z.infer<typeof FinancialYearSchema>;

export const currency = (num: number, withPostfix?: boolean) => {
  const postfix = withPostfix ? (num < 0 ? "DR" : "CR") : "";

  return `${new Intl.NumberFormat("en-in", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 2,
    minimumFractionDigits: 2,
    signDisplay: "never",
  }).format(num)} ${postfix}`;
};

export const fireDateString = (date: Date) => {
  //@ts-expect-error
  const is = typeof date?.toDate === "function";
  //@ts-expect-error timestamp to date
  return dayjs(is ? date.toDate() : date)
    .format("MMM-DD, YY")
    .toString();
};

export const fireDate = (date: Date): Date => {
  //@ts-expect-error
  const is = typeof date.toDate === "function";
  //@ts-expect-error timestamp to date
  return is ? date.toDate() : date;
};

export const getBase64 = (file: File): Promise<string> => {
  return new Promise((resolve) => {
    let fileInfo;
    let baseURL = "";
    // Make new FileReader
    let reader = new FileReader();

    // Convert the file to base64 text
    reader.readAsDataURL(file);

    // on reader load somthing...
    reader.onload = () => {
      //@ts-ignore
      baseURL = reader.result;

      console.log(baseURL);
      resolve(baseURL);
    };
  });
};
