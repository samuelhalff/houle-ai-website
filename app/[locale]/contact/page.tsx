import { Metadata } from "next";
import { generateMetadataForPage } from "@/src/lib/metadata";
import { Button } from "@/src/components/ui/button";
import { EnvelopeIcon } from "@/src/components/icons/EnvelopeIcon";
import { PhoneIcon } from "@/src/components/icons/PhoneIcon";
import { WhatsAppIcon } from "@/src/components/icons/WhatsAppIcon";
import { getWhatsAppContent, getWhatsAppLink } from "@/src/lib/whatsapp";
import { ContactForm } from "@/src/components/ui/contact-form-client";
import PageFaq, { faqEntries } from "@/src/components/seo/PageFaq";
import { getCspNonce } from "@/src/lib/csp";
import { getTranslationsRecord } from "@/src/lib/i18n";
import ContactChannelLink from "@/src/components/ui/contact-channel-link";

const BOOKING_URL = "https://outlook.office.com/bookwithme/user/409097336fec47ef9ad61beeef96c884@houle.ai/meetingtype/L5kPsZfevE6i7S7hiOL8Cg2?anonymous&ismsaljsauthenabled&ep=mlink";

export async function generateMetadata(
  props: { params: Promise<{ locale: string }> }
): Promise<Metadata> {
  const { locale } = await props.params;
  return await generateMetadataForPage(
    locale as "en" | "fr" | "de" | "es" | "pt",
    "/contact"
  );
}

const copy = {
  en: {
    title: "Get in touch",
    subtitle: "Tell us what you need. Together we’ll decide whether a small AI pilot makes sense and what to measure.",
    callLabel: "Call",
    callTitle: "Free first call.",
    callDescription:
      "The fastest way to discuss your use case, your data constraints, and next steps.",
    bookingButton: "Book a call",
    writeLabel: "Or write to us",
    emailLabel: "Email",
    emailDescription: "Best if you already know what you need.",
    whatsappDescription: "Quick questions, short updates, and easy follow-up.",
    formIntro: "Send us a message",
    labels: {
      name: "Name",
      companyName: "Company (optional)",
      phone: "Phone (optional)",
      email: "Email",
      message: "How can we help?",
      consent: "I consent to being contacted by houle",
      submit: "Send",
      sending: "Sending...",
      messageGuide: "Describe one task in a sentence or two. Use a fictional example and leave out client or confidential information.",
      followUp: "We use your email to follow up. Sending a message does not book a call.",
      emailAlternative: "You can also email us at",
      optionalContact: "Company and phone (optional)",
      messageHint: "500 characters maximum",
      attributionNotice:
        "Unless you refused cookies, with your message we also send how you found our site (referring site, campaign, pages viewed during this visit). Details in our privacy policy.",
      privacyLink: "privacy policy",
    },
    placeholders: {
      name: "Your name",
      companyName: "Your company",
      phone: "Phone number",
      email: "you@company.com",
      message: "What would you like to do?",
    },
    errors: {
      required: "This field is required",
      invalidEmail: "Invalid email address",
      maxLength: "Your message is longer than 500 characters.",
      consent: "Please confirm consent",
    },
    result: {
      successTitle: "Message sent",
      successBody: "Thank you, your message has been sent. We'll reply soon.",
      sendAnother: "Send another message",
      errorBody:
        "Your message could not be sent. It is still in the form: check your connection and try again, or write to us at ",
    },
    foundVia: {
      label: "How did you find us? (optional)",
      placeholder: "Choose",
      options: [
        { value: "google", label: "Google" },
        { value: "ai_assistant", label: "ChatGPT / other AI assistant" },
        { value: "linkedin", label: "LinkedIn" },
        { value: "recommendation", label: "Recommendation" },
        { value: "other", label: "Other" },
      ],
      detailLabel: "Tell us more (optional)",
      detailPlaceholderAi: "For example, what you asked the AI",
      detailPlaceholderOther: "For example, an event, an article, a partner",
    },
  },
  fr: {
    title: "Contactez-nous",
    subtitle: "Parlez-nous de votre besoin. Nous verrons ensemble si un petit pilote IA est utile et quels résultats mesurer.",
    callLabel: "Appel",
    callTitle: "Premier appel gratuit.",
    callDescription:
      "Le moyen le plus simple pour parler de votre cas d'usage, de vos contraintes de données et des prochaines étapes.",
    bookingButton: "Réserver un appel",
    writeLabel: "Ou écrivez-nous",
    emailLabel: "E-mail",
    emailDescription: "Idéal si vous savez déjà ce dont vous avez besoin.",
    whatsappDescription:
      "Pour des questions rapides, un suivi simple ou un premier échange.",
    formIntro: "Envoyez-nous un message",
    labels: {
      name: "Nom",
      companyName: "Entreprise (optionnel)",
      phone: "Téléphone (optionnel)",
      email: "E-mail",
      message: "Comment pouvons-nous vous aider ?",
      consent: "J’accepte d’être contacté par houle",
      submit: "Envoyer",
      sending: "Envoi...",
      messageGuide: "Une ou deux phrases sur votre besoin suffisent. Utilisez un exemple fictif, sans données client ni informations confidentielles.",
      followUp: "Votre e-mail nous permet de vous répondre. L’envoi du message ne réserve aucun créneau.",
      emailAlternative: "Vous pouvez aussi écrire à",
      optionalContact: "Entreprise et téléphone (facultatif)",
      messageHint: "500 caractères maximum",
      attributionNotice:
        "Sauf si vous avez refusé les cookies, nous transmettons aussi avec votre message la façon dont vous avez trouvé notre site (site d'origine, campagne, pages consultées pendant cette visite). Détails dans notre politique de confidentialité.",
      privacyLink: "politique de confidentialité",
    },
    placeholders: {
      name: "Votre nom",
      companyName: "Votre entreprise",
      phone: "Numéro de téléphone",
      email: "vous@entreprise.com",
      message: "Que souhaitez-vous faire ?",
    },
    errors: {
      required: "Ce champ est requis",
      invalidEmail: "Adresse e-mail invalide",
      maxLength: "Votre message dépasse 500 caractères.",
      consent: "Veuillez confirmer votre consentement",
    },
    result: {
      successTitle: "Message envoyé",
      successBody: "Merci, votre message a bien été envoyé. Nous vous répondrons bientôt.",
      sendAnother: "Envoyer un autre message",
      errorBody:
        "Votre message n'a pas pu être envoyé. Il est toujours dans le formulaire : vérifiez votre connexion et réessayez, ou écrivez-nous à ",
    },
    foundVia: {
      label: "Comment nous avez-vous trouvés ? (optionnel)",
      placeholder: "Choisir",
      options: [
        { value: "google", label: "Google" },
        { value: "ai_assistant", label: "ChatGPT / autre assistant IA" },
        { value: "linkedin", label: "LinkedIn" },
        { value: "recommendation", label: "Recommandation" },
        { value: "other", label: "Autre" },
      ],
      detailLabel: "Précisez (optionnel)",
      detailPlaceholderAi: "Par exemple, ce que vous avez demandé à l'IA",
      detailPlaceholderOther: "Par exemple, un événement, un article, un partenaire",
    },
  },
  de: {
    title: "Kontakt aufnehmen",
    subtitle: "Was möchten Sie erreichen? Wir klären gemeinsam, ob ein kleines KI-Pilotprojekt sinnvoll ist und was wir messen sollten.",
    callLabel: "Anruf",
    callTitle: "Erstes Gespräch gratis.",
    callDescription:
      "Der schnellste Weg, um Ihren Anwendungsfall, Ihre Datenvorgaben und die nächsten Schritte zu besprechen.",
    bookingButton: "Anruf buchen",
    writeLabel: "Oder schreiben Sie uns",
    emailLabel: "E-Mail",
    emailDescription:
      "Ideal, wenn Sie bereits wissen, wobei wir Ihnen helfen sollen.",
    whatsappDescription:
      "Für kurze Fragen, schnelle Rückfragen und einfache Updates.",
    formIntro: "Senden Sie uns eine Nachricht",
    labels: {
      name: "Name",
      companyName: "Firma (optional)",
      phone: "Telefon (optional)",
      email: "E-Mail",
      message: "Wie können wir helfen?",
      consent: "Ich stimme zu, von houle kontaktiert zu werden",
      submit: "Senden",
      sending: "Wird gesendet...",
      messageGuide: "Ein bis zwei Sätze zu Ihrer Aufgabe genügen. Verwenden Sie ein fiktives Beispiel ohne Kundendaten oder vertrauliche Angaben.",
      followUp: "Über Ihre E-Mail-Adresse können wir Ihnen antworten. Mit der Nachricht buchen Sie noch keinen Termin.",
      emailAlternative: "Sie erreichen uns auch unter",
      optionalContact: "Firma und Telefon (optional)",
      messageHint: "Höchstens 500 Zeichen",
      attributionNotice:
        "Sofern Sie Cookies nicht abgelehnt haben, übermitteln wir mit Ihrer Nachricht auch, wie Sie auf unsere Website gekommen sind (verweisende Website, Kampagne, während dieses Besuchs angesehene Seiten). Details in unserer Datenschutzerklärung.",
      privacyLink: "Datenschutzerklärung",
    },
    placeholders: {
      name: "Ihr Name",
      companyName: "Ihr Unternehmen",
      phone: "Telefonnummer",
      email: "sie@firma.com",
      message: "Was möchten Sie erreichen?",
    },
    errors: {
      required: "Dieses Feld ist erforderlich",
      invalidEmail: "Ungültige E-Mail-Adresse",
      maxLength: "Ihre Nachricht ist länger als 500 Zeichen.",
      consent: "Bitte bestätigen Sie die Zustimmung",
    },
    result: {
      successTitle: "Nachricht gesendet",
      successBody: "Danke, Ihre Nachricht wurde gesendet. Wir antworten Ihnen bald.",
      sendAnother: "Weitere Nachricht senden",
      errorBody:
        "Ihre Nachricht konnte nicht gesendet werden. Sie steht noch im Formular: Prüfen Sie Ihre Verbindung und versuchen Sie es erneut, oder schreiben Sie uns an ",
    },
    foundVia: {
      label: "Wie haben Sie uns gefunden? (optional)",
      placeholder: "Auswählen",
      options: [
        { value: "google", label: "Google" },
        { value: "ai_assistant", label: "ChatGPT / anderer KI-Assistent" },
        { value: "linkedin", label: "LinkedIn" },
        { value: "recommendation", label: "Empfehlung" },
        { value: "other", label: "Andere" },
      ],
      detailLabel: "Genauer (optional)",
      detailPlaceholderAi: "Zum Beispiel, was Sie die KI gefragt haben",
      detailPlaceholderOther: "Zum Beispiel eine Veranstaltung, ein Artikel, ein Partner",
    },
  },
  es: {
    title: "Contactar",
    subtitle: "Cuéntenos qué necesita. Veremos juntos si un pequeño piloto de IA tiene sentido y qué resultados medir.",
    callLabel: "Llamada",
    callTitle: "Primera llamada gratis.",
    callDescription:
      "La forma más rápida de hablar de su caso de uso, sus restricciones de datos y los próximos pasos.",
    bookingButton: "Reservar una llamada",
    writeLabel: "O escríbanos",
    emailLabel: "Correo",
    emailDescription:
      "Ideal si ya sabe qué necesita y quiere compartir algo de contexto.",
    whatsappDescription:
      "Para preguntas rápidas, seguimiento simple y una primera conversación.",
    formIntro: "Envíenos un mensaje",
    labels: {
      name: "Nombre",
      companyName: "Empresa (opcional)",
      phone: "Teléfono (opcional)",
      email: "Correo electrónico",
      message: "¿Cómo podemos ayudar?",
      consent: "Acepto ser contactado por houle",
      submit: "Enviar",
      sending: "Enviando...",
      messageGuide: "Describa una tarea en una o dos frases. Use un ejemplo ficticio sin datos de clientes ni información confidencial.",
      followUp: "Su correo nos permite responderle. Enviar un mensaje no reserva una cita.",
      emailAlternative: "También puede escribir a",
      optionalContact: "Empresa y teléfono (opcional)",
      messageHint: "500 caracteres como máximo",
      attributionNotice:
        "Salvo que haya rechazado las cookies, junto con su mensaje enviamos también cómo llegó a nuestro sitio (sitio de origen, campaña, páginas vistas durante esta visita). Más detalles en nuestra política de privacidad.",
      privacyLink: "política de privacidad",
    },
    placeholders: {
      name: "Su nombre",
      companyName: "Su empresa",
      phone: "Número de teléfono",
      email: "tu@empresa.com",
      message: "¿Qué desea hacer?",
    },
    errors: {
      required: "Este campo es obligatorio",
      invalidEmail: "Dirección de correo electrónico inválida",
      maxLength: "Su mensaje supera los 500 caracteres.",
      consent: "Confirme su consentimiento",
    },
    result: {
      successTitle: "Mensaje enviado",
      successBody: "Gracias, su mensaje se ha enviado. Le responderemos pronto.",
      sendAnother: "Enviar otro mensaje",
      errorBody:
        "No se pudo enviar su mensaje. Sigue en el formulario: compruebe su conexión y vuelva a intentarlo, o escríbanos a ",
    },
    foundVia: {
      label: "¿Cómo nos encontró? (opcional)",
      placeholder: "Elegir",
      options: [
        { value: "google", label: "Google" },
        { value: "ai_assistant", label: "ChatGPT / otro asistente de IA" },
        { value: "linkedin", label: "LinkedIn" },
        { value: "recommendation", label: "Recomendación" },
        { value: "other", label: "Otro" },
      ],
      detailLabel: "Precise (opcional)",
      detailPlaceholderAi: "Por ejemplo, lo que le preguntó a la IA",
      detailPlaceholderOther: "Por ejemplo, un evento, un artículo, un socio",
    },
  },
  pt: {
    title: "Entre em contato",
    subtitle: "Diga-nos do que precisa. Vamos avaliar em conjunto se um pequeno piloto de IA faz sentido e que resultados medir.",
    callLabel: "Ligação",
    callTitle: "Primeiro contato grátis.",
    callDescription:
      "A forma mais rápida de conversar sobre o seu caso de uso, as suas restrições de dados e os próximos passos.",
    bookingButton: "Agendar uma ligação",
    writeLabel: "Ou fale conosco por escrito",
    emailLabel: "E-mail",
    emailDescription:
      "Ideal se você já sabe do que precisa e quer enviar mais contexto.",
    whatsappDescription:
      "Para perguntas rápidas, acompanhamento simples e um primeiro contato.",
    formIntro: "Envie-nos uma mensagem",
    labels: {
      name: "Nome",
      companyName: "Empresa (opcional)",
      phone: "Telefone (opcional)",
      email: "E-mail",
      message: "Como podemos ajudar?",
      consent: "Concordo em ser contatado pela houle",
      submit: "Enviar",
      sending: "Enviando...",
      messageGuide: "Descreva uma tarefa numa ou duas frases. Use um exemplo fictício, sem dados de clientes nem informações confidenciais.",
      followUp: "O seu e-mail permite-nos responder. O envio da mensagem não marca uma reunião.",
      emailAlternative: "Também pode escrever para",
      optionalContact: "Empresa e telefone (opcional)",
      messageHint: "Máximo de 500 caracteres",
      attributionNotice:
        "Salvo se tiver recusado os cookies, junto com a sua mensagem enviamos também como você chegou ao nosso site (site de origem, campanha, páginas vistas durante esta visita). Detalhes na nossa política de privacidade.",
      privacyLink: "política de privacidade",
    },
    placeholders: {
      name: "Seu nome",
      companyName: "Sua empresa",
      phone: "Número de telefone",
      email: "voce@empresa.com",
      message: "O que pretende fazer?",
    },
    errors: {
      required: "Este campo é obrigatório",
      invalidEmail: "Endereço de e-mail inválido",
      maxLength: "A sua mensagem ultrapassa 500 caracteres.",
      consent: "Por favor confirme o consentimento",
    },
    result: {
      successTitle: "Mensagem enviada",
      successBody: "Obrigado, a sua mensagem foi enviada. Responderemos em breve.",
      sendAnother: "Enviar outra mensagem",
      errorBody:
        "Não foi possível enviar a sua mensagem. Ela continua no formulário: verifique a ligação e tente novamente, ou escreva-nos para ",
    },
    foundVia: {
      label: "Como nos encontrou? (opcional)",
      placeholder: "Escolher",
      options: [
        { value: "google", label: "Google" },
        { value: "ai_assistant", label: "ChatGPT / outro assistente de IA" },
        { value: "linkedin", label: "LinkedIn" },
        { value: "recommendation", label: "Recomendação" },
        { value: "other", label: "Outro" },
      ],
      detailLabel: "Especifique (opcional)",
      detailPlaceholderAi: "Por exemplo, o que perguntou à IA",
      detailPlaceholderOther: "Por exemplo, um evento, um artigo, um parceiro",
    },
  },
} as const;

export default async function ContactPage(
  props: { params: Promise<{ locale: "en" | "fr" | "de" | "es" | "pt" }> }
) {
  const { locale: rawLocale } = await props.params;
  const locale = rawLocale || "en";
  const strings = copy[locale] || copy.en;
  const whatsapp = getWhatsAppContent(locale);
  const whatsappLink = getWhatsAppLink(locale);
  const nonce = await getCspNonce();
  const faq = (getTranslationsRecord(locale, "contact").Faq ?? {}) as { Title?: string; Items?: unknown };

  return (
    <div className="mx-auto w-full max-w-[1200px] px-5 py-6 sm:px-8 space-y-5">
      {/* Page title */}
      <div className="abstract-background mx-auto max-w-3xl text-center space-y-3">
        <p className="text-[0.68rem] font-semibold uppercase tracking-[0.26em] text-brand-hover dark:text-brand">
          {locale === "fr" ? "Contact"
          : locale === "de" ? "Kontakt"
          : locale === "es" ? "Contacto"
          : locale === "pt" ? "Contato"
          : "Contact"}
        </p>
        <h1 className="text-4xl font-semibold tracking-tight text-foreground sm:text-5xl">
          {strings.title}
        </h1>
        <p className="site-hero-description text-base text-muted-foreground max-w-2xl mx-auto leading-6">
          {strings.subtitle}
        </p>
        <div className="flex flex-wrap items-center justify-center gap-x-3 text-sm">
          <span>{strings.callTitle}</span>
          <ContactChannelLink
            href={BOOKING_URL}
            channel="booking"
            placement="contact_intro"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-11 items-center gap-2 font-semibold text-brand-hover underline underline-offset-4 dark:text-brand"
          >
            <PhoneIcon className="size-4" aria-hidden="true" />
            {strings.bookingButton}
          </ContactChannelLink>
        </div>
      </div>

      <div className="mx-auto max-w-3xl">
        <div className="text-center">
          <h2 className="text-lg font-semibold">{strings.formIntro}</h2>
        </div>
        <ContactForm
          locale={locale}
          showTitle={false}
          showSubtitle={false}
          strings={strings}
        />
      </div>
      <div id="booking" className="mx-auto grid scroll-mt-24 max-w-5xl gap-5 rounded-2xl border bg-surface-tint/40 px-6 py-6 md:grid-cols-2 md:px-8 md:py-8">
          <div className="space-y-5">
            <div className="inline-flex items-center gap-2 rounded-full bg-brand-soft px-3 py-1 text-xs font-medium text-brand-hover dark:text-brand">
              <PhoneIcon className="size-3.5" />
              {strings.callLabel}
            </div>
            <div className="space-y-2">
              <h2 className="text-2xl font-semibold tracking-tight">
                {strings.callTitle}
              </h2>
              <p className="max-w-2xl text-sm leading-6 text-muted-foreground sm:text-base">
                {strings.callDescription}
              </p>
            </div>
            <Button asChild size="lg" className="btn-main-cta rounded-full bg-foreground px-6 text-background">
              <ContactChannelLink
                href={BOOKING_URL}
                channel="booking"
                placement="contact_page"
                target="_blank"
                rel="noopener noreferrer"
              >
                <span>{strings.bookingButton}</span>
              </ContactChannelLink>
            </Button>
          </div>

          <div className="space-y-3 rounded-2xl border bg-background p-4 sm:p-5">
            <p className="text-sm font-medium text-foreground">
              {strings.writeLabel}
            </p>
            <ContactChannelLink
              href={whatsappLink}
              channel="whatsapp"
              placement="contact_page"
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-start gap-3 rounded-xl border border-border/70 px-4 py-3 transition-colors hover:bg-accent/40"
            >
              <span className="mt-0.5 inline-flex size-9 items-center justify-center rounded-full bg-[#25D366]/12 text-[#1e9e53]">
                <WhatsAppIcon className="size-5" />
              </span>
              <span className="space-y-0.5">
                <span className="block text-sm font-medium text-foreground">
                  {whatsapp.contactLabel}
                </span>
                <span className="block text-sm text-muted-foreground">
                  {strings.whatsappDescription}
                </span>
              </span>
            </ContactChannelLink>
            <ContactChannelLink
              href="mailto:contact@houle.ai"
              channel="email"
              placement="contact_page"
              className="flex items-start gap-3 rounded-xl border border-border/70 px-4 py-3 transition-colors hover:bg-accent/40"
            >
              <span className="mt-0.5 inline-flex size-9 items-center justify-center rounded-full bg-brand-soft text-brand">
                <EnvelopeIcon className="size-5" />
              </span>
              <span className="space-y-0.5">
                <span className="block text-sm font-medium text-foreground">
                  {strings.emailLabel}
                </span>
                <span className="block text-sm text-muted-foreground">
                  {strings.emailDescription}
                </span>
                <span className="block text-sm text-brand">
                  contact@houle.ai
                </span>
              </span>
            </ContactChannelLink>
          </div>
      </div>

      <PageFaq compact nonce={nonce} title={faq.Title || "FAQ"} items={faqEntries(faq.Items)} />
    </div>
  );
}
