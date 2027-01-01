/** Una consulta que falló. `message` se muestra tal cual y `code` sirve para decidir, como indica el contrato. */
export class ApiError extends Error {
  constructor(
    readonly code: string,
    message: string,
  ) {
    super(message);
  }
}

/** Lee un recurso de la API. Cualquier falla llega como `ApiError`. */
export async function get<T>(path: string, signal: AbortSignal): Promise<T> {
  const response = await fetch(`/api/v1${path}`, { signal }).catch(() => {
    throw new ApiError('sin-conexion', 'No hay conexión con el servidor. Revisa tu red e intenta de nuevo.');
  });
  // Un servidor sin la API puede contestar con éxito otra cosa, como la página del sitio: eso no es una respuesta.
  const body = await response.json().catch(() => null);
  if (response.ok && body !== null) return body;
  throw new ApiError(
    body?.error?.code ?? 'servicio-no-disponible',
    body?.error?.message ?? 'El servicio no está disponible. Intenta de nuevo en unos minutos.',
  );
}
