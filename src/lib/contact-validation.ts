import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";
import { CONTACT_MESSAGE_MAX } from "./contact-submit";

export type ContactErrors = {
  required: string;
  invalidEmail: string;
  maxLength: string;
  consent: string;
};

/**
 * Required: name, e-mail, message and the contact consent. Spaces alone never
 * satisfy a required field; the message limit counts the trimmed text.
 */
export function createContactSchema(errors: ContactErrors) {
  return z.object({
    name: z.string().trim().min(1, { message: errors.required }),
    email: z.string().trim().min(1, { message: errors.required }).email({ message: errors.invalidEmail }),
    company: z.string().optional(),
    phone: z.string().optional(),
    // Optional, never validated: it must not block a submission.
    foundVia: z.string().optional(),
    foundViaDetail: z.string().optional(),
    // Offer the visitor came from (?sujet=), prefilled and editable.
    context: z.string().max(200).optional(),
    message: z
      .string()
      .trim()
      .min(1, { message: errors.required })
      .max(CONTACT_MESSAGE_MAX, { message: errors.maxLength }),
    consent: z.boolean().refine((val) => val === true, { message: errors.consent }),
  });
}

export const contactResolver = (errors: ContactErrors) => zodResolver(createContactSchema(errors));
