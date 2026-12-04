import { notFound } from 'next/navigation';

// Any URL no other route matches lands here, so the 404 renders inside the
// (user) layout (header, footer, fonts, user.css) instead of the bare root layout.
export default function CatchAll() {
  notFound();
}
