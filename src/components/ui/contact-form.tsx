"use client";

import { FC, useMemo } from "react";
import { Card, CardContent } from "@/src/components/ui/card";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/src/components/ui/form";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Input } from "@/src/components/ui/input";
import { Button } from "@/src/components/ui/button";
import { Checkbox } from "@/src/components/ui/checkbox";
import { Textarea } from "@/src/components/ui/textarea";
import { toast, Toaster } from "sonner";
import { getGaClientId, trackEvent } from "@/src/lib/analytics";
import { currentPageUrl, getAttributionPayload } from "@/src/lib/attribution";
import { flattenAttribution } from "@/src/lib/attribution-schema";
import {
  FOUND_VIA_DETAIL_MAX,
  FOUND_VIA_LABELS_FR,
  FOUND_VIA_WITH_DETAIL,
  normalizeFoundVia,
} from "@/src/lib/found-via";
import { intentContext } from "@/src/data/contact-intents";
import React from "react";

// We keep the types and defaults outside the component
type FormValues = z.infer<ReturnType<typeof createFormSchema>>;

const defaultValues = {
  name: "",
  email: "",
  message: "",
  consent: false,
  company: "",
  phone: "",
  foundVia: "",
  foundViaDetail: "",
  context: "",
};

// Build the schema from provided error messages (server-supplied)
const createFormSchema = (errors: {
  required: string;
  invalidEmail: string;
  maxLength: string;
  consent: string;
}) =>
  z.object({
    name: z.string().min(1, { message: errors.required }),
    email: z.string().email({ message: errors.invalidEmail }),
    company: z.string().optional(),
    phone: z.string().optional(),
    // Optional, never validated: it must not block a submission.
    foundVia: z.string().optional(),
    foundViaDetail: z.string().optional(),
    // Offer the visitor came from (?sujet=), prefilled and editable.
    context: z.string().max(200).optional(),
    message: z
      .string()
      .min(1, { message: errors.required })
      .max(500, { message: errors.maxLength }),
    consent: z.boolean().refine((val) => val === true, {
      message: errors.consent,
    }),
  });

const FORMSPARK_ACTION_URL = "https://api.formspark.io/87gnJVqRJ";

interface ContactFormProps {
  showTitle?: boolean;
  showSubtitle?: boolean;
  strings: {
    title: string;
    subtitle: string;
    labels: {
      name: string;
      companyName: string;
      phone: string;
      email: string;
      message: string;
      consent: string;
      submit: string;
      sending: string;
      /** One-line notice about the attribution sent with the message. */
      attributionNotice?: string;
    };
    placeholders: {
      name: string;
      companyName: string;
      phone: string;
      email: string;
      message: string;
    };
    errors: {
      required: string;
      invalidEmail: string;
      maxLength: string;
      consent: string;
    };
    toasts: {
      success: string;
      error: string;
    };
    /** Optional « Comment nous avez-vous trouvés ? » select (src/lib/found-via.ts). */
    foundVia?: {
      label: string;
      placeholder: string;
      options: ReadonlyArray<{ label: string; value: string }>;
      detailLabel: string;
      detailPlaceholderAi: string;
      detailPlaceholderOther: string;
    };
  };
}

const ContactForm: FC<ContactFormProps> = ({
  showTitle = true,
  showSubtitle = true,
  strings,
}) => {
  const [sending, setSending] = React.useState(false);
  const startedRef = React.useRef(false);

  const handleFormStart = () => {
    if (startedRef.current) return;
    startedRef.current = true;
    trackEvent("contact_form_start", { form_location: window.location.pathname });
  };

  // Memoize schema based on provided error strings
  const formSchema = useMemo(
    () => createFormSchema(strings.errors),
    [strings.errors]
  );

  const form = useForm<FormValues>({
    resolver: zodResolver(formSchema),
    defaultValues,
    mode: "onTouched",
  });

  const foundViaValue = form.watch("foundVia");

  // Product intent carried from the page's contact action (src/data/contact-intents.ts):
  // read after hydration, shown as an editable field, sent with the message.
  const [intent, setIntent] = React.useState<ReturnType<typeof intentContext>>(null);
  React.useEffect(() => {
    const found = intentContext(document.documentElement.lang || "fr", window.location.search);
    if (!found) return;
    setIntent(found);
    form.setValue("context", found.value);
  }, [form]);

  // Handle form submission using async fetch API
  const onSubmit = async (data: FormValues) => {
    setSending(true);
    
    try {
      const gaClientId = getGaClientId();
      const { foundVia: rawFoundVia, foundViaDetail: rawDetail, context: rawContext, ...fields } = data;
      const context = rawContext?.trim();
      const found = normalizeFoundVia(rawFoundVia, rawDetail);
      const response = await fetch(FORMSPARK_ACTION_URL, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
        },
        // First-party attribution: pathnames/origins only (lib/attribution).
        body: JSON.stringify({
          ...fields,
          // French label for the notification email; detail only when given.
          ...(found.foundVia ? { foundVia: FOUND_VIA_LABELS_FR[found.foundVia] } : {}),
          ...(found.foundViaDetail ? { foundViaDetail: found.foundViaDetail } : {}),
          ...(context ? { context } : {}),
          pageUrl: currentPageUrl(),
          ...flattenAttribution(getAttributionPayload()),
          ...(gaClientId ? { gaClientId } : {}),
        }),
      });

      if (!response.ok) {
        throw new Error("Form submission failed");
      }

      trackEvent("generate_lead", {
        // Standard GA4 conversion; the site-specific name travels as a parameter.
        lead_name: "houle_contact_form",
        method: "contact_form",
        form_location: window.location.pathname,
        // Select value only: the free-text detail never goes to analytics.
        ...(found.foundVia ? { found_via: found.foundVia } : {}),
        ...(intent ? { intent: intent.intent } : {}),
      });
      form.reset(defaultValues);
      toast.success(strings.toasts.success, {
        duration: 5000,
      });
    } catch (error) {
      console.error("Contact form submission error:", error);
      trackEvent("form_submit_error", {
        method: "contact_form",
        form_location: window.location.pathname,
      });
      toast.error(strings.toasts.error);
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="p-1 xs:p-3 md:p-3 w-full max-w-[var(--breakpoint-xl)] mx-auto">
      {showTitle && (
        <h2 className="mb-3 text-center xs:mb-14 text-2xl/7 font-bold sm:text-3xl sm:tracking-tight mt-0 animate-in fade-in duration-700">
          {strings.title}
        </h2>
      )}
      {showSubtitle && <p className="w-full text-center">{strings.subtitle}</p>}
      <div className="flex items-center justify-center">
        <Card className="my-3 max-w-[1200px] min-w-[350px] w-full mb-15 animate-in slide-in-from-bottom-7 duration-500">
          <CardContent>
            <Toaster position="top-center" />
            <Form {...form}>
              <form
                className="ph-no-capture flex flex-col gap-6"
                id="contact-form"
                onSubmit={form.handleSubmit(onSubmit)}
                onFocusCapture={handleFormStart}
                aria-busy={sending}
              >
                {intent && (
                  <FormField
                    control={form.control}
                    name="context"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel className="form-label">{intent.label}</FormLabel>
                        <FormControl>
                          <Input
                            {...field}
                            name="context"
                            disabled={sending}
                            className={"border-color-primary"}
                            maxLength={200}
                            aria-describedby="contact-context-hint"
                          />
                        </FormControl>
                        <p id="contact-context-hint" className="text-xs text-muted-foreground">
                          {intent.hint}
                        </p>
                      </FormItem>
                    )}
                  />
                )}
                <div className="flex flex-col md:flex-row justify-between gap-4">
                  <FormField
                    control={form.control}
                    name="name"
                    render={({ field }) => (
                      <FormItem className="flex-auto">
                        <FormLabel className="form-label">
                          {strings.labels.name}
                          <span className="text-green-600">*</span>
                        </FormLabel>
                        <FormControl>
                          <Input
                            {...field}
                            name="name"
                            placeholder={strings.placeholders.name}
                            disabled={sending}
                            className={"border-color-primary"}
                            autoComplete="name"
                            required
                          />
                        </FormControl>
                        <FormMessage className="place-self-start text-primary-red m-1!" />
                      </FormItem>
                    )}
                  />
                </div>
                <FormField
                  control={form.control}
                  name="company"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel className="form-label">
                        {strings.labels.companyName}
                      </FormLabel>
                      <FormControl>
                        <Input
                          {...field}
                          name="company"
                          placeholder={strings.placeholders.companyName}
                          disabled={sending}
                          className={"border-color-primary"}
                          autoComplete="organization"
                        />
                      </FormControl>
                      <FormMessage className="place-self-start text-primary-red m-1!" />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="phone"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel className="form-label">
                        {strings.labels.phone}
                      </FormLabel>
                      <FormControl>
                        <Input
                          {...field}
                          name="phone"
                          placeholder={strings.placeholders.phone}
                          disabled={sending}
                          className={"border-color-primary"}
                          autoComplete="tel"
                        />
                      </FormControl>
                      <FormMessage className="place-self-start text-primary-red m-1!" />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="email"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel className="form-label">
                        {strings.labels.email}
                        <span className="text-green-600">*</span>
                      </FormLabel>
                      <FormControl>
                        <Input
                          {...field}
                          name="email"
                          type="email"
                          placeholder={strings.placeholders.email}
                          disabled={sending}
                          className={"border-color-primary"}
                          autoComplete="email"
                          required
                        />
                      </FormControl>
                      <FormMessage className="place-self-start text-primary-red m-1!" />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="message"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel className="form-label">
                        {strings.labels.message}
                        <span className="text-green-600">*</span>
                      </FormLabel>
                      <FormControl>
                        <Textarea
                          {...field}
                          name="message"
                          rows={8}
                          placeholder={strings.placeholders.message}
                          disabled={sending}
                          className={"border-color-primary"}
                          required
                        />
                      </FormControl>
                      <FormMessage className="place-self-start text-primary-red m-1!" />
                    </FormItem>
                  )}
                />
                {strings.foundVia ? (
                  <div className="flex flex-col gap-3">
                    <FormField
                      control={form.control}
                      name="foundVia"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel className="form-label">
                            {strings.foundVia!.label}
                          </FormLabel>
                          <div className="relative">
                            <FormControl>
                              <select
                                {...field}
                                disabled={sending}
                                className={`border-color-primary dark:bg-input/30 border-input border-opacity-20 dark:border-opacity-20 flex h-9 w-full appearance-none rounded-md border bg-transparent px-3 py-1 pr-9 text-base shadow-xs outline-none transition-[color,box-shadow] focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 disabled:cursor-not-allowed disabled:opacity-50 md:text-sm ${field.value ? "" : "text-muted-foreground"}`}
                              >
                                <option value="">{strings.foundVia!.placeholder}</option>
                                {strings.foundVia!.options.map((option) => (
                                  <option
                                    key={option.value}
                                    value={option.value}
                                    className="text-foreground"
                                  >
                                    {option.label}
                                  </option>
                                ))}
                              </select>
                            </FormControl>
                            <svg
                              aria-hidden="true"
                              viewBox="0 0 16 16"
                              fill="none"
                              stroke="currentColor"
                              strokeWidth="1.5"
                              className="pointer-events-none absolute right-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
                            >
                              <path d="M4 6l4 4 4-4" strokeLinecap="round" strokeLinejoin="round" />
                            </svg>
                          </div>
                        </FormItem>
                      )}
                    />
                    {foundViaValue && FOUND_VIA_WITH_DETAIL.has(foundViaValue) ? (
                      <FormField
                        control={form.control}
                        name="foundViaDetail"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel className="form-label">
                              {strings.foundVia!.detailLabel}
                            </FormLabel>
                            <FormControl>
                              <Input
                                {...field}
                                type="text"
                                autoComplete="off"
                                maxLength={FOUND_VIA_DETAIL_MAX}
                                placeholder={
                                  foundViaValue === "ai_assistant"
                                    ? strings.foundVia!.detailPlaceholderAi
                                    : strings.foundVia!.detailPlaceholderOther
                                }
                                disabled={sending}
                                className={"border-color-primary"}
                              />
                            </FormControl>
                          </FormItem>
                        )}
                      />
                    ) : null}
                  </div>
                ) : null}
                <FormField
                  control={form.control}
                  name="consent"
                  render={({ field }) => (
                    <FormItem className="flex flex-col">
                      <div className="flex flex-row content-center justify-items-start items-center gap-3">
                        <FormControl>
                          <Checkbox
                            checked={field.value}
                            onCheckedChange={field.onChange}
                            disabled={sending}
                            className="w-4 h-4 text-blue-600 bg-gray-200 border-gray-700 rounded-sm focus:ring-blue-500 dark:focus:ring-blue-700 dark:ring-offset-gray-800 focus:ring-2 dark:bg-gray-800 dark:border-gray-400"
                          />
                        </FormControl>
                        <FormLabel className="mt-0! hover:cursor-pointer">
                          {strings.labels.consent}
                          <span className="text-green-600">*</span>
                        </FormLabel>
                      </div>
                      <FormMessage className="text-primary-red m-1! place-self-start" />
                    </FormItem>
                  )}
                />
                {strings.labels.attributionNotice ? (
                  <p className="text-xs text-muted-foreground">
                    {strings.labels.attributionNotice}
                  </p>
                ) : null}
                <Button
                  type="submit"
                  disabled={sending}
                  style={{ cursor: "pointer" }}
                >
                  {sending ? (
                    <span className="inline-flex items-center gap-2">
                      <svg
                        className="animate-spin size-4"
                        viewBox="0 0 24 24"
                        aria-hidden
                      >
                        <circle
                          className="opacity-25"
                          cx="12"
                          cy="12"
                          r="10"
                          stroke="currentColor"
                          strokeWidth="4"
                          fill="none"
                        />
                        <path
                          className="opacity-75"
                          fill="currentColor"
                          d="M4 12a8 8 0 018-8v4a4 4 0 00-4 4H4z"
                        />
                      </svg>
                      {strings.labels.sending || "Sending..."}
                    </span>
                  ) : (
                    <>{strings.labels.submit}</>
                  )}
                </Button>
              </form>
            </Form>
          </CardContent>
        </Card>
      </div>
    </div>
  );
};

export default ContactForm;
