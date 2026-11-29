import clsx from "clsx";
import Image from "next/image";
import { ComponentProps } from "react";
import { Ads } from "@/db/schema";

type Props = {
  ad: Ads;
  imageClassName?: string;
  autoHeight?: boolean;
  sizes?: string;
};

const AdsCard = ({
  ad,
  imageClassName,
  autoHeight = true,
  sizes = "320px",
  ...rest
}: Props & ComponentProps<"div">) => {
  return (
    <div
      {...rest}
      className={clsx(
        "relative shadow-xs overflow-hidden shrink-0 w-full",
        rest.className,
      )}
    >
      {autoHeight ? (
        <Image
          src={ad.image}
          alt="Advertisement"
          width={0}
          height={0}
          sizes={sizes}
          className={clsx("w-full h-auto block", imageClassName)}
          unoptimized={ad.image.startsWith("http")}
        />
      ) : (
        <Image
          src={ad.image}
          alt="Advertisement"
          fill
          className={clsx("w-full h-full", imageClassName)}
          unoptimized={ad.image.startsWith("http")}
        />
      )}
    </div>
  );
};

export default AdsCard;
