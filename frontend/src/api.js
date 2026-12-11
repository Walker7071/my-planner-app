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

  // Zwracamy standardowy obiekt fetch z doklejonymi nagłówkami.
  // Jeśli serwer odrzuci token (wygasł albo klucz się zmienił), czyścimy go i wracamy do ekranu logowania.
  return fetch(url, { ...options, headers }).then((response) => {
    if (token && (response.status === 401 || response.status === 403)) {
      localStorage.removeItem('jwtToken');
      window.location.reload();
    }
    return response;
  });
};