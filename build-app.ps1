# Builds My Planner as a normal Windows program: dist\My Planner\My Planner.exe
# Building needs Node.js 22+ and a JDK 21 (JAVA_HOME). The finished program needs neither.
# Your data is kept in %USERPROFILE%\.my-planner, so building again never touches it.
$ErrorActionPreference = 'Stop'
$root = $PSScriptRoot
$app = "$root\dist\My Planner"

function Invoke-Step($name, [scriptblock]$run) {
    Write-Host "== $name" -ForegroundColor Cyan
    $ErrorActionPreference = 'Continue' # a tool that prints a warning has not failed; the exit code decides
    & $run
    if ($LASTEXITCODE) { throw "$name failed" }
}

if (-not $env:JAVA_HOME -or -not (Test-Path "$env:JAVA_HOME\bin\jpackage.exe")) {
    throw 'Set JAVA_HOME to a JDK 21 folder, for example: $env:JAVA_HOME = "C:\path\to\jdk-21"'
}
if (Get-Process 'My Planner' -ErrorAction SilentlyContinue) {
    throw 'My Planner is running. Turn it off first: Settings, Turn the program off.'
}

Push-Location "$root\frontend"
try {
    if (-not (Test-Path node_modules)) { Invoke-Step 'Install packages' { npm.cmd ci } }
    Invoke-Step 'Build the pages' { npm.cmd run build }
} finally { Pop-Location }

Push-Location "$root\backend"
try { Invoke-Step 'Package the server' { .\mvnw.cmd -q -B clean package '-DskipTests' } } finally { Pop-Location }

# jpackage copies its whole input folder, so it gets one that holds only the jar.
$jar = "$root\dist\jar"
New-Item -ItemType Directory -Force $jar | Out-Null
Copy-Item "$root\backend\target\my-planner.jar" $jar
if (Test-Path $app) { Remove-Item -Recurse -Force $app }
Invoke-Step 'Create the program' {
    & "$env:JAVA_HOME\bin\jpackage.exe" --type app-image --name 'My Planner' --app-version 3.4.0 `
        --input $jar --main-jar my-planner.jar --dest "$root\dist" --icon "$root\packaging\my-planner.ico" `
        --add-modules 'java.se,jdk.unsupported,jdk.crypto.ec,jdk.zipfs' `
        --jlink-options '--strip-debug --no-header-files --no-man-pages --compress zip-6' `
        --java-options '-Dplanner.desktop=true' --java-options '-Xmx512m'
}
Remove-Item -Recurse -Force $jar
Copy-Item "$root\LICENSE" "$app\LICENSE.txt"
Write-Host "Ready: $app\My Planner.exe" -ForegroundColor Green
