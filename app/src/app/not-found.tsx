import Link from "next/link";

export default function NotFound() {
  return (
    <p>
      This page does not exist.{" "}
      <Link className="text-brand underline" href="/">
        Go to tenders
      </Link>
    </p>
  );
}
