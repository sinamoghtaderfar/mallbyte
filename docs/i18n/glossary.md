# Translation glossary

Use these terms consistently in interface messages, backend catalogs and notification templates. The English column is the source text. When a term needs a different form in a sentence (plural, case, possessive), keep the same root word.

Mallbyte, product names, brand names, store names, SKUs, barcodes, order and ticket numbers, UUIDs, URLs, email addresses and established acronyms (API, CMS, MFA, OTP, SKU, TOTP, CSV, IRR, UTC) are never translated.

## Tone

| Language | Register |
| --- | --- |
| English | Plain, concise international English. Sentence case for labels and headings. |
| German | Formal *Sie* throughout. Nouns capitalized; marketplace compounds are written closed (*Lagerbestand*, *Rücksendeantrag*). Neutral wording rather than gendered forms where possible (*Verkaufskonto* instead of *Verkäuferkonto* when the person is not the subject). |
| Persian | Contemporary standard Persian with formal address (شما). Persian digits in prose, Persian punctuation (، ؛ ؟ «»). Zero-width non-joiner (U+200C, half-space) in compounds and verb prefixes: می‌شود، سفارش‌ها، علاقه‌مندی‌ها، به‌روزرسانی. Use ی and ک, never Arabic ي and ك. |
| Turkish | Formal *siz* forms. Correct dotted/dotless i (İ/i, I/ı) and ç ğ ö ş ü. Suffixes after numbers and codes use an apostrophe (*#1024 numaralı sipariş*, *SKU'lar*). |

## Core terms

| English | Persian | German | Turkish |
| --- | --- | --- | --- |
| Product | محصول | Produkt | Ürün |
| Catalog | کاتالوگ | Katalog | Katalog |
| Category | دسته‌بندی | Kategorie | Kategori |
| Brand | برند | Marke | Marka |
| Seller | فروشنده | Verkäufer | Satıcı |
| Store (seller storefront) | فروشگاه | Shop | Mağaza |
| Customer | مشتری | Kunde | Müşteri |
| Cart | سبد خرید | Warenkorb | Sepet |
| Checkout | تکمیل خرید | Kasse | Siparişi tamamla |
| Order | سفارش | Bestellung | Sipariş |
| Order item | قلم سفارش | Bestellposition | Sipariş kalemi |
| Payment | پرداخت | Zahlung | Ödeme |
| Refund | بازپرداخت وجه | Rückerstattung | Para iadesi |
| Return (of goods) | مرجوعی | Rücksendung | İade |
| Return request | درخواست مرجوعی | Rücksendeantrag | İade talebi |
| Shipment | مرسوله | Sendung | Gönderi |
| Shipping | ارسال | Versand | Kargo |
| Tracking number | کد رهگیری | Sendungsnummer | Takip numarası |
| Warehouse | انبار | Lager | Depo |
| Inventory | موجودی انبار | Bestand | Envanter |
| Stock (quantity) | موجودی | Lagerbestand | Stok |
| Stock transfer | انتقال موجودی | Umlagerung | Stok transferi |
| Settlement | تسویه‌حساب | Abrechnung | Hakediş |
| Payout | واریز | Auszahlung | Ödeme aktarımı |
| Commission | کارمزد | Provision | Komisyon |
| Ledger | دفتر کل | Hauptbuch | Defter |
| Reconciliation | تطبیق حساب | Abgleich | Mutabakat |
| Discount | تخفیف | Rabatt | İndirim |
| Wishlist | علاقه‌مندی‌ها | Wunschliste | Favoriler |
| Review | دیدگاه | Bewertung | Değerlendirme |
| Rating | امتیاز | Bewertung (Sterne) | Puan |
| Address | نشانی | Adresse | Adres |
| Notification | اعلان | Benachrichtigung | Bildirim |
| Support ticket | تیکت پشتیبانی | Supportanfrage | Destek talebi |
| Account | حساب کاربری | Konto | Hesap |
| Profile | نمایه | Profil | Profil |
| Sign in | ورود | Anmelden | Giriş yap |
| Sign out | خروج | Abmelden | Çıkış yap |
| Verification code (OTP) | کد تأیید | Bestätigungscode | Doğrulama kodu |
| Verification (identity/seller) | احراز هویت | Verifizierung | Doğrulama |
| Two-step verification (MFA) | تأیید دومرحله‌ای | Zwei-Faktor-Authentifizierung | İki adımlı doğrulama |
| Authenticator app | برنامه احراز هویت | Authenticator-App | Kimlik doğrulama uygulaması |
| Permission | مجوز دسترسی | Berechtigung | Yetki |
| Role | نقش | Rolle | Rol |
| Audit log | گزارش ممیزی | Prüfprotokoll | Denetim kaydı |
| Moderation | بازبینی | Moderation | Moderasyon |
| Draft | پیش‌نویس | Entwurf | Taslak |
| Published | منتشرشده | Veröffentlicht | Yayında |
| Pending review | در انتظار بازبینی | Prüfung ausstehend | İnceleme bekliyor |
| Approved | تأییدشده | Genehmigt | Onaylandı |
| Rejected | ردشده | Abgelehnt | Reddedildi |
| Translation | ترجمه | Übersetzung | Çeviri |
| Original language | زبان اصلی | Originalsprache | Orijinal dil |
| Dashboard | داشبورد | Dashboard | Panel |
| Observability | پایش سامانه | Observability | Gözlemlenebilirlik |
| Offboarding (seller exit) | خروج فروشنده | Verkäufer-Offboarding | Satıcı ayrılış süreci |

## Review status

The English source was written for the product. German, Persian and Turkish were drafted for natural marketplace usage and checked for terminology consistency, placeholders and plural forms by automated tests. They have **not** been reviewed by professional native-speaker translators or legal reviewers. Before a production launch in a market, ask native speakers to review at least: legal and policy wording in CMS pages, checkout and payment confirmations, refund and return conditions, seller settlement and commission wording, and security emails.
