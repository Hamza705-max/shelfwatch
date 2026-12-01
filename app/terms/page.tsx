import type { Metadata } from "next";
import { ContactLine, LegalPage } from "@/components/legal/legal-page";

export const metadata: Metadata = { title: "Terms of use" };

export default function TermsPage() {
  return (
    <LegalPage title="Terms of use">
      <p>By creating an account or using ShelfWatch, you agree to these terms.</p>

      <section>
        <h2>The service</h2>
        <p>ShelfWatch helps you record stock, sales and deliveries, and estimates when products will run out. It is provided as is, and features may change.</p>
      </section>

      <section>
        <h2>Forecasts are estimates</h2>
        <p>Restock dates, order quantities and other predictions are calculated from the sales you record. They are guides, not guarantees. Check them against your own knowledge of your shop before you order. ShelfWatch isn&apos;t responsible for stock shortages, over-ordering or lost sales.</p>
      </section>

      <section>
        <h2>Your account</h2>
        <ul>
          <li>Keep your password private. You&apos;re responsible for what happens in your account.</li>
          <li>Give accurate information, and only add data you&apos;re allowed to use.</li>
          <li>Don&apos;t try to access other people&apos;s data, overload the service, or use it for anything unlawful.</li>
        </ul>
      </section>

      <section>
        <h2>Fair use</h2>
        <p>To keep the service fast for everyone, each account can have up to 10 shops, each shop up to 5,000 products and 5,000 photos, and uploads and sign-ins are rate limited.</p>
      </section>

      <section>
        <h2>Your data</h2>
        <p>Your shop data belongs to you. You can export it as a CSV file and delete your account at any time. See the <a className="text-primary underline" href="/privacy">privacy policy</a> for details.</p>
      </section>

      <section>
        <h2>Ending your use</h2>
        <p>You can stop using ShelfWatch and delete your account whenever you like. Accounts that break these terms may be suspended.</p>
      </section>

      <section>
        <h2>Contact</h2>
        <ContactLine />
      </section>
    </LegalPage>
  );
}
