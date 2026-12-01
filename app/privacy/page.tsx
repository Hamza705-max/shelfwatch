import type { Metadata } from "next";
import { ContactLine, LegalPage } from "@/components/legal/legal-page";

export const metadata: Metadata = { title: "Privacy policy" };

export default function PrivacyPage() {
  return (
    <LegalPage title="Privacy policy">
      <p>
        This page explains, in plain language, what ShelfWatch stores about you and your shop, why, and what you can do about it.
      </p>

      <section>
        <h2>What we store</h2>
        <ul>
          <li><strong>Your account:</strong> your name, email address and a scrambled version of your password (a one-way hash, so nobody can read your actual password).</li>
          <li><strong>Your shops:</strong> the shop details you enter (name, type, location, phone, currency) and your settings.</li>
          <li><strong>Your stock:</strong> products, prices, suppliers, stock levels, sales and deliveries you record, and product photos you add.</li>
          <li><strong>Security records:</strong> a short-lived record of failed sign-ins and request counts per connection, used to block password guessing and abuse. These are deleted after about a day.</li>
        </ul>
      </section>

      <section>
        <h2>Why we store it</h2>
        <p>Only to run the service for you: to sign you in, show your shop&apos;s stock, and calculate restock forecasts. We don&apos;t sell your data, show ads, or use tracking or analytics cookies.</p>
      </section>

      <section>
        <h2>Cookies</h2>
        <p>We use one cookie, <code>sw_session</code>, which keeps you signed in for up to 30 days. It can&apos;t be read by scripts on the page and is removed when you sign out. Your theme choice and last-opened shop are saved in your browser&apos;s own storage.</p>
      </section>

      <section>
        <h2>Who can see your data</h2>
        <ul>
          <li>Only you, when signed in to your account. Other ShelfWatch users can&apos;t see your shops, stock or photos.</li>
          <li>Your data is stored with Cloudflare, which hosts ShelfWatch.</li>
          <li>When you scan or type a barcode for a new product, only the barcode number is sent to <a className="text-primary underline" href="https://world.openfoodfacts.org" rel="noreferrer" target="_blank">Open Food Facts</a>, a free public product database, to look up the product&apos;s name and photo.</li>
        </ul>
      </section>

      <section>
        <h2>Your choices</h2>
        <ul>
          <li>Change your name and password in Settings → Account.</li>
          <li>Download your products and stock as a spreadsheet (CSV) from Settings → Data &amp; sync.</li>
          <li>Delete your account in Settings → Account. This permanently removes your account and all your shops, products, history and photos.</li>
        </ul>
      </section>

      <section>
        <h2>Security</h2>
        <p>Connections are encrypted (HTTPS). Passwords are hashed with a slow, salted algorithm. Repeated failed sign-ins are blocked for a while. Product photos can only be viewed by the shop&apos;s owner.</p>
      </section>

      <section>
        <h2>Contact</h2>
        <ContactLine />
      </section>
    </LegalPage>
  );
}
