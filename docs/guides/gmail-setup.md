# Set up Gmail tracking

CareerOS can read the job emails in your Gmail and keep your applications up to date. You run your own copy, so you use your own Google credentials. It takes about ten minutes, once.

CareerOS asks for read-only access (`gmail.readonly`). It cannot send, change or delete email.

## 1. Create a Google project

1. Open the [Google Cloud console](https://console.cloud.google.com/) with the Google account whose Gmail you want to track.
2. Create a project, for example "CareerOS".
3. Open **APIs & Services → Library**, find **Gmail API** and choose **Enable**.

## 2. Choose who can sign in

There are two ways. Try the first; if Google does not offer Gmail access there, use the second.

**Personal (only you).** Open the [Personal mode page](https://console.cloud.google.com/auth/overview/personal) and follow it. Only the Google account that created the project can sign in. [Google says](https://support.google.com/cloud/answer/15549945) this mode needs no review, shows no warning, and its access does not expire after 7 days. Google does not say whether Gmail access is allowed in this mode, and a project cannot leave it later.

**External.** In **Google Auth Platform → Audience**, choose **External**, then **Publish app** so the status is "In production".

- Google shows a "Google hasn't verified this app" page when you connect. It is your own app: choose **Advanced**, then continue.
- Do not leave the status at "Testing". Google ends access after 7 days there, and you would have to connect again every week.

## 3. Create the credentials

1. Open **Google Auth Platform → Clients** and create a client of type **Web application**.
2. Under **Authorized redirect URIs**, add this address exactly:

   ```text
   http://localhost:3000/api/gmail/callback
   ```

   If you open CareerOS at another address, use that one in front of `/api/gmail/callback`.
3. Copy the client ID and client secret into the `.env` file in the CareerOS folder:

   ```text
   GOOGLE_CLIENT_ID=...
   GOOGLE_CLIENT_SECRET=...
   ```

4. Restart CareerOS.

## 4. Connect

Open **Applications** and choose **Connect Gmail**. The first import reads the last six months. After that, CareerOS checks every 15 minutes while it is running. Change that with `GMAIL_SYNC_MINUTES`.

## What it does with your email

- Gmail's own search picks out messages that look job-related. Only those are read.
- Plain rules decide what each one means. No AI is involved unless you turn it on in Settings, and then only for emails that do not clearly name the company or role.
- It stores the sender, subject, date, and the few lines shown on the card. It does not store the email itself.
- Your Google access is encrypted with `BYOK_ENCRYPTION_KEY`.
- Disconnecting removes the access and keeps your applications.

## How well it works

The rules were written using 139 real emails from one inbox. They were then scored once on 55 emails from the same inbox that had not been used, mostly on the short preview text: 49 of 55 (89%) got the right type. No confirmation, rejection or interview was mistaken for another stage. The clear mistakes were then fixed, so expect a similar or slightly better result, but every inbox differs.

It only sees what arrives by email. Applications without a confirmation, or sent from another address, will not appear. When an email is unclear, CareerOS asks instead of guessing, and every change can be undone.

## If something goes wrong

| What you see | What to do |
|---|---|
| "redirect_uri_mismatch" on Google's page | The address in step 3 differs from the one you use. They must match exactly. |
| "The Gmail API is not turned on in your Google project" | Do step 1.3, then wait a minute. |
| "Google needs you to connect again" every week | The app is still in "Testing". See step 2. |
| "This server isn't set up for Gmail yet" | The two values are missing from `.env`, or CareerOS was not restarted. |
