/** Profile photo, or a coloured circle with the first letter. */
export function Avatar({ name, photo, id, size = 40 }: { name: string; photo?: string; id: number; size?: number }) {
  const hue = (id * 47) % 360;
  if (photo) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={`/api/photo/${photo}`} alt="" width={size} height={size} className="shrink-0 rounded-full object-cover" style={{ width: size, height: size }} />;
  }
  return (
    <span aria-hidden="true" className="grid shrink-0 place-items-center rounded-full font-bold text-white"
      style={{ width: size, height: size, background: `hsl(${hue} 45% 42%)`, fontSize: size * 0.45 }}>
      {name.trim().charAt(0).toUpperCase() || "?"}
    </span>
  );
}
