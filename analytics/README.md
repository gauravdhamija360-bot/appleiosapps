# Analytics setup: Google Tag Manager + GA4

The website loads GTM container **GTM-N9LHWWKX** on every page except `/admin`, with Google Consent Mode v2 and a cookie banner. Every interaction is pushed to `window.dataLayer`. GTM sends these events to Google Analytics 4 only after the tags below are set up in GTM.

## 1. Create a GA4 property (once)

1. Go to <https://analytics.google.com>, then **Admin → Create → Property**, and name it `appleiosapps.com`.
2. Under **Data streams**, choose **Add stream → Web** and enter `https://appleiosapps.com`.
3. Copy the **Measurement ID**. It looks like `G-ABC123XYZ`.
4. In the stream settings, keep **Enhanced measurement** on. It tracks page views, outbound clicks, site search and video. Turn its **Form interactions** off, because the site sends its own form events.

> **Current setup (December 2026):** GA4 `G-WG5Q539F4Q` is loaded by a Google tag in GTM, and the website now sends all of its own events straight to that property with `gtag()` (see `frontend/src/analytics.js`). **Don't** import the three "GA4 event" tags below, or every event will be counted twice. Section 2 only applies if you remove the direct sending from the code.

## 2. Import the ready-made GTM container

1. Go to <https://tagmanager.google.com> and open container **GTM-N9LHWWKX**.
2. Open **Admin → Import Container** and choose `analytics/gtm-container-appleiosapps.json`.
3. For the workspace, pick **Existing → Default Workspace**. For the import option, pick **Merge → Overwrite conflicting**. Click **Confirm**.
4. Open **Variables → GA4 Measurement ID** and replace `G-XXXXXXXXXX` with your ID.
5. Click **Preview**, open https://appleiosapps.com, accept cookies and click around. You should see the events fire.
6. Click **Submit → Publish**.

The import contains these items:

| Item | What it does |
|---|---|
| Google tag - GA4 | Loads GA4 on every page, with page views |
| GA4 event - Engagement | Sends CTA, navigation, FAQ, scroll, section, time and filter events |
| GA4 event - Leads & form | Sends form start, form errors and `generate_lead` |
| GA4 event - Live chat | Sends chat open, start, messages, handoff to a human and agent replies |
| 38 data layer variables | Pass each event parameter on to GA4 |

## 3. Mark your conversions in GA4

Go to **GA4 → Admin → Events**. Once the events appear, which takes up to 24 hours, mark these as **Key events**:

- `generate_lead`: a quote form was sent, or a chat visitor sent 3 or more messages. This is your main "customer" event.
- `chat_handoff_request`: a visitor asked to talk to a human.
- `contact_email_click` and `contact_phone_click`

## 4. Register custom dimensions so parameters appear in reports

Go to **GA4 → Admin → Custom definitions → Create custom dimension**, with scope *Event*. Create the dimensions that matter most to you:

`app_type`, `budget_range`, `engagement_model`, `timeline`, `lead_source`, `cta_text`, `cta_location`, `section_id`, `faq_question`, `app_category`, `chat_trigger`, `chat_mode`, `quick_reply`.

Create a custom **metric** for `percent_scrolled`, `engaged_seconds` and `message_number` if you want averages of them.

## Every event the site sends

| Event | When | Parameters |
|---|---|---|
| `visitor_context` | Each visit | first_touch_source, first_touch_medium, first_touch_campaign, returning_visitor |
| `cta_click` | Any button or "Get a quote" style link | cta_text, cta_location (section), cta_target |
| `nav_click` / `footer_click` | Menu or footer links | nav_item / footer_item, target |
| `section_view` | A section scrolls into view (once per section) | section_id, sections_seen |
| `scroll_depth` | 25, 50, 75, 90 and 100% of the page | percent_scrolled |
| `engaged_time` | Active time on the page: 30 s, 1, 2, 5 and 10 min | engaged_seconds |
| `app_category_filter` | "Apps we build" filter chips | app_category |
| `faq_open` | A FAQ question is opened | faq_question |
| `contact_email_click` / `contact_phone_click` | mailto: / tel: links | link_location |
| `form_start` | First field of the quote form focused | first_field |
| `form_validation_error` | Submit with missing fields | error_fields |
| `form_submit_error` | Server or network error | error_message |
| `generate_lead` | Quote form sent successfully | app_type, engagement_model, budget_range, timeline, has_phone, has_company, lead_source=contact_form |
| `generate_lead` | Visitor sends their 3rd chat message | lead_source=live_chat, chat_mode |
| `chat_teaser_shown` / `chat_open` / `chat_close` | Chat bubble shown, opened or closed | chat_trigger (launcher / teaser / page_button) |
| `chat_start` | Chat intro form submitted | gave_name, gave_email (true/false only) |
| `chat_message_sent` / `chat_engaged` | Visitor messages (first one = engaged) | chat_mode, message_number, quick_reply |
| `chat_handoff_request` | "Talk to a human" pressed | agents_online |
| `chat_agent_joined` / `chat_agent_reply_received` | A team member joins or replies | — |
| `chat_quote_click` | "Request a quote" in the chat | — |
| `consent_update` | Cookie banner choice | consent_choice |

**Privacy:** no names, emails, phone numbers or message text are ever sent to Google. They stay in your own database.

## Lead source in the admin console

The site also stores each visitor's first-touch source in your database, so you can see where every lead came from at https://appleiosapps.com/admin. The **Source** column on quote requests and the chat header show values like `google / cpc · spring_sale` or `linkedin.com / referral`.

To track your own campaigns, add UTM tags to the links you share:

```
https://appleiosapps.com/?utm_source=linkedin&utm_medium=social&utm_campaign=ai_chatbot_launch
https://appleiosapps.com/?utm_source=newsletter&utm_medium=email&utm_campaign=dec_2026
```

## Useful GA4 reports for winning more clients

- **Reports → Acquisition → Traffic acquisition**: which channels bring visitors who convert (`generate_lead`).
- **Explore → Funnel exploration**: build the funnel `section_view (apps)` → `cta_click` → `form_start` → `generate_lead` to see where visitors drop off.
- **Explore → Free form**: `generate_lead` broken down by `app_type` and `budget_range` shows which app types sell best.
- **Explore → Free form**: `cta_click` by `cta_text` and `cta_location` shows which buttons work.
- **Engagement → Events**: `faq_open` by `faq_question` shows what buyers worry about. Answer those questions higher up the page.
- Link **Google Search Console** (Admin → Product links) to see which Google searches bring visitors.
