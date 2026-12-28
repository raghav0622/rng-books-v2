import dayjs from "dayjs";

import { z } from "zod";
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
    }

    return {
      errors: [
        {
          message: errorMessage(err),
        },
      ],
    };
  }
}

function errorMessage(err: unknown) {
  if (err instanceof Error && err.message) {
    return err.message;
  }

  if (
    err &&
    typeof err === "object" &&
    "message" in err &&
    typeof err.message === "string" &&
    err.message
  ) {
    return err.message;
  }

  return "Something went wrong";
}

export async function APIErrorNotification(fn: () => Promise<void>) {
  try {
    await fn();
  } catch {
    return;
  }
}

export function cleanEmpty<T extends Record<string, any>>(o: T): T {
  const obj: Record<string, any> = { ...o };
  Object.keys(obj).forEach((key) => {
    if (obj[key] === undefined) {
      obj[key] = null;
    }
  });

  return obj as T;
}

export function toFirestorePayload<T>(value: T): T {
  if (value instanceof Date) {
    return value;
  }

  if (
    value &&
    typeof value === "object" &&
    typeof (value as { toDate?: unknown }).toDate === "function"
  ) {
    return (value as unknown as { toDate: () => Date }).toDate() as T;
  }

  if (Array.isArray(value)) {
    return value.map((item) => toFirestorePayload(item)) as T;
  }

  if (value && Object.prototype.toString.call(value) === "[object Object]") {
    const out: Record<string, unknown> = {};
    Object.entries(value as Record<string, unknown>).forEach(([key, entry]) => {
      if (entry !== undefined) {
        out[key] = toFirestorePayload(entry);
      }
    });
    return out as T;
  }

  return value;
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

/** Made once: setting it up takes far longer than writing an amount with it. */
const rupees = new Intl.NumberFormat("en-in", {
  style: "currency",
  currency: "INR",
  maximumFractionDigits: 2,
  minimumFractionDigits: 2,
  signDisplay: "never",
});

export const currency = (num: number, withPostfix?: boolean) => {
  const postfix = withPostfix ? (num < 0 ? "DR" : "CR") : "";
  return `${rupees.format(num)} ${postfix}`;
};

type FirestoreTimestamp = { toDate: () => Date };
type FirestoreDate = Date | string | FirestoreTimestamp;

function isFirestoreTimestamp(value: object): value is FirestoreTimestamp {
  return typeof (value as FirestoreTimestamp).toDate === "function";
}

export const fireDateString = (value?: FirestoreDate | null) => {
  const date =
    value && typeof value === "object" && isFirestoreTimestamp(value)
      ? value.toDate()
      : value;

  return dayjs(date ?? undefined)
    .format("DD-MM-YY")
    .toString();
};

export const fireDate = (value: FirestoreDate): Date => {
  if (typeof value === "string") {
    return new Date(value);
  }
  return isFirestoreTimestamp(value) ? value.toDate() : value;
};

export const isWithinDays = (
  value: dayjs.ConfigType,
  start: Date,
  end: Date
) => {
  const day = dayjs(value).startOf("day");
  if (!day.isValid()) {
    return false;
  }

  return (
    !day.isBefore(dayjs(start).startOf("day")) &&
    !day.isAfter(dayjs(end).startOf("day"))
  );
};

export const getBase64 = (file: File): Promise<string> => {
  return new Promise((resolve) => {
    let baseURL = "";
    // Make new FileReader
    let reader = new FileReader();

    // Convert the file to base64 text
    reader.readAsDataURL(file);

    // on reader load somthing...
    reader.onload = () => {
      baseURL = typeof reader.result === "string" ? reader.result : "";
      resolve(baseURL);
    };
  });
};
