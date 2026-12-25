"use client";

import { FC, useMemo } from "react";
import { Card, CardContent } from "@/src/components/ui/card";
import {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/src/components/ui/form";
import { useForm, type Resolver } from "react-hook-form";
import type { createContactSchema } from "@/src/lib/contact-validation";
import type { z } from "zod";
import { Input } from "@/src/components/ui/input";
import { Button } from "@/src/components/ui/button";
import { Textarea } from "@/src/components/ui/textarea";
import { trackEvent } from "@/src/lib/analytics";
import {
  CONTACT_MESSAGE_MAX,
  createContactSubmitter,
  readSubmissionContext,
} from "@/src/lib/contact-submit";
import { FOUND_VIA_DETAIL_MAX, FOUND_VIA_WITH_DETAIL } from "@/src/lib/found-via";
import { intentContext } from "@/src/data/contact-intents";
import React from "react";

type FormValues = z.infer<ReturnType<typeof createContactSchema>>;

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

/** Visible field boundary (WCAG 1.4.11): existing muted-foreground token. */
const FIELD_CLASS = "border-muted-foreground/70 dark:border-muted-foreground/60";

const CONTACT_EMAIL = "contact@houle.ai";

interface ContactFormProps {
  /** Locale resolved by the contact page (the root <html lang> can lag after client navigation). */
  locale: string;
  showTitle?: boolean;
  showSubtitle?: boolean;
  strings: {
    title: string;
    bookingButton: string;
    subtitle: string;
    labels: {
      name: string;
      companyName: string;
      phone: string;
      email: string;
      message: string;
      /** Message limit, displayed with the counter. */
      messageHint: string;
      messageGuide: string;
      followUp: string;
      emailAlternative: string;
      optionalContact: string;
      consent: string;
      submit: string;
      sending: string;
      /** One-line notice about the attribution sent with the message. */
      attributionNotice?: string;
      /** Words of attributionNotice that link to the privacy policy. */
      privacyLink?: string;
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
    /** Persistent result region (replaces the former toasts). */
    result: {
      successTitle: string;
      successBody: string;
      sendAnother: string;
      /** Ends just before the e-mail address, which is added as a link. */
      errorBody: string;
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

/** The privacy disclosure with its policy words linked to the privacy policy page. */
function privacyNotice(text: string, linkText: string | undefined, href: string): React.ReactNode {
  const at = linkText ? text.indexOf(linkText) : -1;
  if (!linkText || at < 0) return text;
  return (
    <>
      {text.slice(0, at)}
      <a className="underline underline-offset-2 hover:text-foreground" href={href}>
        {linkText}
      </a>
      {text.slice(at + linkText.length)}
    </>
  );
}

const ContactForm: FC<ContactFormProps> = ({
  locale,
  showTitle = true,
  showSubtitle = true,
  strings,
}) => {
  // Submit stays disabled until hydration: no native GET submission that
  // would put the visitor's details in the URL, and nothing replayed.
  const [hydrated, setHydrated] = React.useState(false);
  const [sending, setSending] = React.useState(false);
  const [status, setStatus] = React.useState<"idle" | "success" | "error">("idle");
  const startedRef = React.useRef(false);
  const successRef = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => setHydrated(true), []);

  const submit = useMemo(
    () =>
      createContactSubmitter({
        fetchImpl: (...args) => fetch(...args),
        track: trackEvent,
        readContext: readSubmissionContext,
        formLocation: () => window.location.pathname,
      }),
    [],
  );

  const handleFormStart = () => {
    if (startedRef.current) return;
    startedRef.current = true;
    trackEvent("contact_form_start", { form_location: window.location.pathname });
  };

  // Keep the form available in server HTML. Load Zod only on first validation.
  const resolver = useMemo<Resolver<FormValues>>(() => {
    let validate: Resolver<FormValues> | undefined;
    return async (...args) => {
      try {
        validate ??= (await import("@/src/lib/contact-validation")).contactResolver(strings.errors);
      } catch {
        setStatus("error");
        // handleSubmit clears root errors. Keep focus near the retry alert.
        return { values: {}, errors: { consent: { type: "load" } } };
      }
      return validate(...args);
    };
  }, [strings.errors]);

  const form = useForm<FormValues>({
    resolver,
    defaultValues,
    mode: "onTouched",
  });

  const foundViaValue = form.watch("foundVia");
  const messageLength = (form.watch("message") || "").trim().length;

  React.useEffect(() => {
    if (status === "success") successRef.current?.focus();
  }, [status]);

  // Product intent carried from the page's contact action (src/data/contact-intents.ts):
  // read after hydration, shown as an editable field, sent with the message.
  const [intent, setIntent] = React.useState<ReturnType<typeof intentContext>>(null);
  React.useEffect(() => {
    const found = intentContext(locale, window.location.search);
    if (!found) return;
    setIntent(found);
    form.setValue("context", found.value);
  }, [form, locale]);

  const onSubmit = async (data: FormValues) => {
    if (sending) return;
    setSending(true);
    setStatus("idle");
    const { context: rawContext, ...fields } = data;
    const context = rawContext?.trim();
    const outcome = await submit({
      ...fields,
      ...(context ? { context } : {}),
      // Subject cleared by the visitor: the intent goes with it.
      ...(intent && context ? { intent: intent.intent } : {}),
    });
    setSending(false);
    if (outcome === "success") {
      form.reset(defaultValues);
      // « Send another » starts clean: no subject, no intent from the first message.
      setIntent(null);
      setStatus("success");
    } else if (outcome === "error") {
      // The input stays in the form for a retry.
      setStatus("error");
    }
  };

  const wrap = (children: React.ReactNode) => (
    <div className="p-1 xs:p-3 md:p-3 w-full max-w-[var(--breakpoint-xl)] mx-auto">
      {showTitle && (
        <h2 className="mb-3 text-center xs:mb-14 text-2xl/7 font-bold sm:text-3xl sm:tracking-tight mt-0">
          {strings.title}
        </h2>
      )}
      {showSubtitle && <p className="w-full text-center">{strings.subtitle}</p>}
      <div className="flex items-center justify-center">
        <Card className="my-3 min-w-0 w-full hover:translate-y-0">
          <CardContent className="px-4 sm:px-6">{children}</CardContent>
        </Card>
      </div>
    </div>
  );

  if (status === "success") {
    return wrap(
      <div
        ref={successRef}
        tabIndex={-1}
        role="status"
        className="flex flex-col items-start gap-3 py-4 outline-none"
        data-contact-result="success"
      >
        <h3 className="text-xl font-semibold text-foreground">{strings.result.successTitle}</h3>
        <p className="text-base text-muted-foreground">{strings.result.successBody}</p>
        <Button type="button" variant="outline" onClick={() => setStatus("idle")}>
          {strings.result.sendAnother}
        </Button>
      </div>,
    );
  }

  return wrap(
    <Form {...form}>
      <form
        className="ph-no-capture flex flex-col gap-4"
        id="contact-form"
        onSubmit={form.handleSubmit(onSubmit)}
        onFocusCapture={handleFormStart}
        aria-busy={sending}
        noValidate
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
                    className={FIELD_CLASS}
                    maxLength={200}
                    aria-describedby="contact-context-hint"
                  />
                </FormControl>
                <p id="contact-context-hint" className="text-xs text-muted-foreground">
                  {intent.hint}
                </p>
                {field.value?.trim() === intent.value && (
                  <p className="text-sm text-foreground-secondary" data-intent-next-step>
                    {intent.nextStep}
                  </p>
                )}
              </FormItem>
            )}
          />
        )}
        <FormField
          control={form.control}
          name="name"
          render={({ field }) => (
            <FormItem>
              <FormLabel className="form-label">
                {strings.labels.name}
                <span aria-hidden="true" className="text-green-700 dark:text-green-400">*</span>
              </FormLabel>
              <FormControl>
                <Input
                  {...field}
                  placeholder={strings.placeholders.name}
                  disabled={sending}
                  className={FIELD_CLASS}
                  autoComplete="name"
                  aria-required="true"
                />
              </FormControl>
              <FormMessage className="place-self-start text-destructive m-1!" />
            </FormItem>
          )}
        />
        {/* Required fields first: name, then e-mail; company and phone are optional. */}
        <FormField
          control={form.control}
          name="email"
          render={({ field }) => (
            <FormItem>
              <FormLabel className="form-label">
                {strings.labels.email}
                <span aria-hidden="true" className="text-green-700 dark:text-green-400">*</span>
              </FormLabel>
              <FormControl>
                <Input
                  {...field}
                  type="email"
                  placeholder={strings.placeholders.email}
                  disabled={sending}
                  className={FIELD_CLASS}
                  autoComplete="email"
                  aria-required="true"
                />
              </FormControl>
              <FormMessage className="place-self-start text-destructive m-1!" />
            </FormItem>
          )}
        />
        <FormField
          control={form.control}
          name="message"
          render={({ field }) => (
            <FormItem hasDescription>
              <FormLabel className="form-label">
                {strings.labels.message}
                <span aria-hidden="true" className="text-green-700 dark:text-green-400">*</span>
              </FormLabel>
              <FormDescription className="text-sm leading-5">
                {strings.labels.messageGuide}
                <span className="mt-1 flex justify-between gap-2 text-xs">
                  <span>{strings.labels.messageHint}</span>
                  <span
                    className={messageLength > CONTACT_MESSAGE_MAX ? "font-semibold text-destructive" : undefined}
                    data-contact-counter
                  >
                    {messageLength}/{CONTACT_MESSAGE_MAX}
                  </span>
                </span>
              </FormDescription>
              <FormControl>
                <Textarea
                  {...field}
                  rows={4}
                  placeholder={strings.placeholders.message}
                  disabled={sending}
                  className={FIELD_CLASS}
                  aria-required="true"
                />
              </FormControl>
              <FormMessage className="place-self-start text-destructive m-1!" />
            </FormItem>
          )}
        />
        <details className="border-y border-border">
          <summary className="cursor-pointer py-3 text-sm font-medium">{strings.labels.optionalContact}</summary>
          <div className="grid gap-4 pb-4 sm:grid-cols-2">
            <FormField
              control={form.control}
              name="company"
              render={({ field }) => (
                <FormItem>
                  <FormLabel className="form-label">{strings.labels.companyName}</FormLabel>
                  <FormControl>
                    <Input
                      {...field}
                      placeholder={strings.placeholders.companyName}
                      disabled={sending}
                      className={FIELD_CLASS}
                      autoComplete="organization"
                    />
                  </FormControl>
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="phone"
              render={({ field }) => (
                <FormItem>
                  <FormLabel className="form-label">{strings.labels.phone}</FormLabel>
                  <FormControl>
                    <Input
                      {...field}
                      type="tel"
                      placeholder={strings.placeholders.phone}
                      disabled={sending}
                      className={FIELD_CLASS}
                      autoComplete="tel"
                    />
                  </FormControl>
                </FormItem>
              )}
            />
          </div>
        </details>
        {strings.foundVia ? (
          <details className="text-sm">
            <summary className="cursor-pointer py-3 text-muted-foreground">{strings.foundVia.label}</summary>
            <FormField
              control={form.control}
              name="foundVia"
              render={({ field }) => (
                <FormItem>
                  <FormLabel className="sr-only">{strings.foundVia!.label}</FormLabel>
                  <div className="relative">
                    <FormControl>
                      <select
                        {...field}
                        onChange={(event) => {
                          field.onChange(event);
                          // A detail typed for another choice must not travel with this one.
                          form.setValue("foundViaDetail", "");
                        }}
                        disabled={sending}
                        className={`${FIELD_CLASS} dark:bg-input/30 flex h-9 w-full appearance-none rounded-md border bg-transparent px-3 py-1 pr-9 text-base shadow-xs outline-none transition-[color,box-shadow] focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 disabled:cursor-not-allowed disabled:opacity-50 md:text-sm ${field.value ? "" : "text-muted-foreground"}`}
                      >
                        <option value="">{strings.foundVia!.placeholder}</option>
                        {strings.foundVia!.options.map((option) => (
                          <option key={option.value} value={option.value} className="text-foreground">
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
                    <FormLabel className="form-label">{strings.foundVia!.detailLabel}</FormLabel>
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
                        className={FIELD_CLASS}
                      />
                    </FormControl>
                  </FormItem>
                )}
              />
            ) : null}
          </details>
        ) : null}
        <FormField
          control={form.control}
          name="consent"
          render={({ field, fieldState }) => (
            <FormItem className="flex flex-col">
              <div className="flex flex-row content-center justify-items-start items-center gap-3">
                <FormControl>
                  <input
                    type="checkbox"
                    {...(fieldState.error?.type === "load" && { "aria-describedby": "contact-error" })}
                    ref={field.ref}
                    onBlur={field.onBlur}
                    checked={field.value}
                    onChange={field.onChange}
                    disabled={sending}
                    aria-required="true"
                    className="size-5 shrink-0 accent-brand focus-visible:ring-2"
                  />
                </FormControl>
                <FormLabel className="mt-0! hover:cursor-pointer">
                  {strings.labels.consent}
                  <span aria-hidden="true" className="text-green-700 dark:text-green-400">*</span>
                </FormLabel>
              </div>
              <FormMessage className="text-destructive m-1! place-self-start" />
            </FormItem>
          )}
        />
        {strings.labels.attributionNotice ? (
          <p className="text-xs text-muted-foreground">
            {privacyNotice(strings.labels.attributionNotice, strings.labels.privacyLink, `/${locale}/legal/privacy/`)}
          </p>
        ) : null}
        <div className="space-y-1 text-sm leading-6">
          <p id="contact-follow-up">
            {strings.labels.followUp}{" "}
            <a href="#booking" className="font-medium underline underline-offset-4">{strings.bookingButton}</a>
          </p>
          {status !== "error" && (
            <p>
              {strings.labels.emailAlternative}{" "}
              <a href={`mailto:${CONTACT_EMAIL}`} className="font-medium underline underline-offset-4">{CONTACT_EMAIL}</a>.
            </p>
          )}
        </div>
        {status === "error" ? (
          <div
            id="contact-error"
            role="alert"
            className="rounded-md border border-destructive/60 px-4 py-3 text-sm text-foreground"
            data-contact-result="error"
          >
            {strings.result.errorBody}
            <a className="font-medium underline" href={`mailto:${CONTACT_EMAIL}`}>
              {CONTACT_EMAIL}
            </a>
            .
          </div>
        ) : null}
        <Button type="submit" aria-describedby="contact-follow-up" disabled={!hydrated || sending} aria-disabled={!hydrated || sending}>
          {sending ? (
            <span className="inline-flex items-center gap-2">
              <svg className="animate-spin size-4" viewBox="0 0 24 24" aria-hidden>
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none" />
                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v4a4 4 0 00-4 4H4z" />
              </svg>
              {strings.labels.sending}
            </span>
          ) : (
            <>{strings.labels.submit}</>
          )}
        </Button>
      </form>
    </Form>,
  );
};

export default ContactForm;
