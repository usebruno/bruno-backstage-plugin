export function downloadFile(filename: string, content: string): void {
  const url = URL.createObjectURL(
    new Blob([content], { type: 'application/yaml' }),
  );
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}
