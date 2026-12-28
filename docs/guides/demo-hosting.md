# Host the public demo

The demo is the normal app with `DEMO_MODE=true`. Each visitor who chooses **Try the demo** gets a private copy with made-up data, which is deleted after 24 hours. There is no sign-up, and AI, Gmail, live job search, link import and file upload are switched off, so visitors cannot spend your credits.

| Part | Where | Plan |
|---|---|---|
| Database | [Neon](https://neon.com) | Free |
| API | [Render](https://render.com) | Free to try; paid to stay awake |
| Website | [Vercel](https://vercel.com) | Free |

Do the steps in this order. Never point the demo at a database that holds real accounts.

## 1. Database (Neon)

Create a project in **AWS Asia Pacific (Singapore)**, the same region as the API in `render.yaml`. Copy the connection string with connection pooling turned off. It starts with `postgresql://`.

To host somewhere else, change `region` in `render.yaml` before the first deploy. Render cannot move a service afterwards.

## 2. API (Render)

1. Choose **New → Blueprint** and pick this repository. Render reads `render.yaml`.
2. Fill in the values it asks for:

   | Name | Value |
   |---|---|
   | `DATABASE_URL` | The Neon connection string |
   | `CORS_ORIGIN` | The website address from step 3. Until you know it, enter `https://example.com` |
   | `BETTER_AUTH_URL` | The same website address |
   | `BYOK_ENCRYPTION_KEY` | The output of the command below |

   ```bash
   node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
   ```

3. When it is live, open its address with `/health` at the end. You should see `{"status":"ok"}`.

The API creates its own tables when it starts.

## 3. Website (Vercel)

1. Import this repository and set **Root Directory** to `apps/web`.
2. Add these environment variables:

   | Name | Value |
   |---|---|
   | `CAREEROS_API_URL` | The Render address, without a slash at the end |
   | `DEMO_MODE` | `true` |

3. In the project settings, set the function region to Singapore, so the website is close to the API.
4. Deploy, then put the website's address into `CORS_ORIGIN` and `BETTER_AUTH_URL` on Render.

## 4. Check it

Open the website, choose **Try the demo**, open a card on the Applications board, and sign out.

## Good to know

- On Render's free plan the API [sleeps after 15 idle minutes](https://render.com/docs/free), and the next visitor waits about a minute. Use a paid plan before you put the link on a resume.
- At most 300 copies exist at once.
- The browser only talks to the website, which passes requests on to the API. That is why the two can live on different domains.
