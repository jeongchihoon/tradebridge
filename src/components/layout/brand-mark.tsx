import Image from "next/image";
import Link from "next/link";
import { brand } from "@/config/brand";

export function BrandMark({ href = "/" }: { href?: string }) {
  return (
    <Link href={href} className="flex items-center gap-2 font-semibold tracking-tight">
      <Image src={brand.logo} alt="" width={28} height={28} priority />
      <span>{brand.name}</span>
    </Link>
  );
}
