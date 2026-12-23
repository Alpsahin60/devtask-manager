import Image, { type StaticImageData } from 'next/image';

interface ScreenshotProps {
  light: StaticImageData;
  dark: StaticImageData;
  /** Shown on narrow screens, where a desktop picture would be unreadable. */
  phoneLight?: StaticImageData;
  phoneDark?: StaticImageData;
  sizes: string;
  alt: string;
}

const FRAME = 'h-auto w-full rounded-md border border-line';

export const Screenshot = ({ light, dark, phoneLight, phoneDark, sizes, alt }: ScreenshotProps) => (
  <>
    <div className={phoneLight ? 'hidden sm:block' : undefined}>
      <Image src={light} alt={alt} sizes={sizes} className={`only-light ${FRAME}`} />
      <Image src={dark} alt={alt} sizes={sizes} className={`only-dark ${FRAME}`} />
    </div>
    {phoneLight && phoneDark && (
      <div className="sm:hidden">
        <Image src={phoneLight} alt={alt} sizes="100vw" className={`only-light ${FRAME}`} />
        <Image src={phoneDark} alt={alt} sizes="100vw" className={`only-dark ${FRAME}`} />
      </div>
    )}
  </>
);
