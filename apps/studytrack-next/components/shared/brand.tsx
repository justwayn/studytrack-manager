import Image from "next/image";
import Link from "next/link";

export function Brand({ home = "/" }: { home?: "/" | "/dashboard" }) {
  return (
    <Link className="brand" href={home} aria-label="StudyTrack Manager home">
      <Image
        className="brand-logo"
        src="/assets/studytrack-logo.png"
        alt=""
        width={52}
        height={52}
        unoptimized
      />
      <span>StudyTrack<small>MANAGER</small></span>
    </Link>
  );
}
