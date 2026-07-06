export const fetchWithAuth = (url, options = {}) => {
  // Wyciągamy token z pamięci przeglądarki
  const token = localStorage.getItem('jwtToken');

  // Tworzymy nagłówki, domyślnie dodając Content-Type
  const headers = {
    'Content-Type': 'application/json',
    ...options.headers,
  };

  // Jeśli mamy token, doklejamy go jako Authorization: Bearer
  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }

  // Zwracamy standardowy obiekt fetch z doklejonymi nagłówkami
  return fetch(url, { ...options, headers });
};