# Contributing

Thanks for helping. Every resource Razorpay offers is a small, separate piece of work, so this is an easy project to make your first open-source contribution to.

## Setup

You need Node 22 or newer.

```bash
git clone https://github.com/sahilme41-beep/razorpay-edge.git
cd razorpay-edge
npm install
npm run check   # typecheck, tests, build, smoke test
```

`npm run test:watch` reruns the tests as you edit. If you have Razorpay test-mode keys, `RAZORPAY_KEY_ID=rzp_test_... RAZORPAY_KEY_SECRET=... npm run test:live` checks the client against the real API (live keys are refused).

## Rules the code follows

1. **Web APIs only in `src/`.** Use `fetch`, `crypto.subtle`, `TextEncoder`, `URL`, `Headers`. Nothing from `node:*`, no `Buffer`, no `process`. The build uses no Node types, so `npm run build` fails if one slips in.
2. **No runtime dependencies.**
3. **Match the official SDK's method names and argument order** when it has the same method, so migrating stays a one-line change. Read its source in `node_modules/razorpay/dist/resources/`.
4. **Never retry a request that creates or changes something.** The HTTP layer already only retries `GET`; don't work around it.
5. **Ids go through `segment()`** so user input can't change the path.

## Adding a resource, step by step

Say you're adding Items.

1. **Types.** In `src/types.ts`, add the `Item` entity and its params, following Razorpay's API reference. Mark fields that can be `null` as `| null`.
2. **Resource.** Create `src/resources/items.ts`, copying the shape of `src/resources/plans.ts`:

   ```ts
   export class Items {
     constructor(private readonly http: HttpClient) {}

     create(params: ItemCreateParams, options?: RequestOptions): Promise<Item> {
       return this.http.request("POST", "/items", { body: params }, options);
     }
     // fetch, all, edit, delete...
   }
   ```

3. **Wire it up.** Add `readonly items: Items` to `src/client.ts`, create it in the constructor, and export the type from `src/index.ts`.
4. **Test.** Add `test/items.test.ts`. Use `mockFetch` from `test/helpers.ts` to check the method, URL and body of each call. No real network calls in tests.
5. **Document.** Add a row to the API table in `README.md`, tick the line in `ROADMAP.md`, and add a line to `CHANGELOG.md` under "Unreleased".

Then run `npm run check` and open a pull request.

## Pull requests

- Keep each pull request to one change.
- Say in the description how you checked it: tests, and if you can, a call against Razorpay's test mode (use your own `rzp_test_` keys and never commit them).
- Be kind in reviews. Everyone here is volunteering.
