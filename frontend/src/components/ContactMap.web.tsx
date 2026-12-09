import React from 'react';

type ContactMapProps = {
  latitude: number;
  longitude: number;
};

export default function ContactMap({
  latitude,
  longitude,
}: ContactMapProps) {
  const bbox = [
    longitude - 0.01,
    latitude - 0.008,
    longitude + 0.01,
    latitude + 0.008,
  ].join(',');

  return (
    <iframe
      title="Company location map"
      src={`https://www.openstreetmap.org/export/embed.html?bbox=${bbox}&layer=mapnik&marker=${latitude},${longitude}`}
      loading="lazy"
      style={{ border: 0, width: '100%', height: '100%' }}
    />
  );
}
