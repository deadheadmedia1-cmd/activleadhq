"use client";

import { useEffect, useState } from "react";
import QRCode from "qrcode";
import { formCaptureUrl } from "@/domain/embed";

export function FormQr({ url }: { url: string }) {
  const [image, setImage] = useState("");
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let active = true;
    setImage("");
    setFailed(false);
    void QRCode.toDataURL(url, { errorCorrectionLevel: "M", margin: 2, width: 240 })
      .then((value) => {
        if (active) setImage(value);
      })
      .catch(() => {
        if (active) setFailed(true);
      });
    return () => {
      active = false;
    };
  }, [url]);

  if (failed) return <p role="alert">The code could not be drawn. Share the form address instead.</p>;
  if (!image) return <p role="status">Preparing the form code.</p>;
  return (
    // The code is a local data URL. The image optimizer does not apply.
    // eslint-disable-next-line @next/next/no-img-element
    <img src={image} width={240} height={240} alt="QR code that opens this business inquiry form" />
  );
}

export function FormCode({ path }: { path: string }) {
  const [origin, setOrigin] = useState("");

  useEffect(() => {
    setOrigin(window.location.origin);
  }, []);

  const url = origin ? formCaptureUrl(origin, path) : null;
  if (!origin) return <p role="status">Preparing the form address.</p>;
  if (!url) return <p role="alert">This form address cannot be shared as a code.</p>;
  return (
    <>
      <p><a href={url}>{url}</a></p>
      <FormQr url={url} />
      <p className="muted">A scan opens this form. Scanning does not create an inquiry.</p>
    </>
  );
}
