Set WshShell = CreateObject("WScript.Shell")

' 1. Uruchamiamy serwer w tle (zakładamy, że użytkownik ma zainstalowaną Javę)
WshShell.Run "javaw -jar backend-0.0.1-SNAPSHOT.jar", 0, False

' 2. Czekamy 6 sekund na wczytanie bazy danych i serwera
WScript.Sleep 6000

' 3. Uruchamiamy przeglądarkę jako czyste okno aplikacji
WshShell.Run "cmd /c start chrome --app=http://localhost:8080", 0, False