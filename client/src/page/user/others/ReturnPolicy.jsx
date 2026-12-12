import React from "react";
import { Link } from "react-router-dom";
import { storeEmail } from "@/lib/storeContact";

export default function ReturnPolicy() {
  return (
    // Starts on the shared site column (index.css --site-gutter) like every other page; text keeps a narrow reading width.
    <main className="min-h-[65vh] bg-[#090b08] text-[#f5f7f2] px-[var(--site-gutter)] py-14">
      <article className="max-w-3xl space-y-9 leading-relaxed">
        <h1 className="text-4xl font-bold">Shipping and returns</h1>
        <section id="shipping" className="scroll-mt-28 space-y-3">
          <h2 className="text-2xl font-semibold">Shipping and tracking</h2>
          <p>Enter your delivery address at checkout to see the available shipping options and charges for your market.</p>
          <p>Use your order details to view delivery status. If you checked out as a guest, use your order number and checkout email on the tracking page.</p>
          <Link className="inline-block text-[#9cff00] underline" to="/track-order">Track your order</Link>
        </section>
        <section className="space-y-3">
          <h2 className="text-2xl font-semibold">Request a return</h2>
          <p>To request a return within seven days of delivery, email <a className="text-[#9cff00] underline" href={`mailto:${storeEmail}`}>{storeEmail}</a> with your order ID and a description of the issue. Include photos of any damage or incorrect item if available.</p>
        </section>
        <section className="space-y-3">
          <h2 className="text-2xl font-semibold">After you submit</h2>
          <p>The PITBULL team reviews your request and provides instructions for approved returns. Keep the item, its packaging, and your order details until you hear from the team.</p>
        </section>
      </article>
    </main>
  );
}
