param(
    [string]$Jdk = $env:JAVA_HOME,
    [string]$BuildTools = (Join-Path "$env:ANDROID_HOME" 'build-tools/35.0.0'),
    [string]$AndroidJar = (Join-Path "$env:ANDROID_HOME" 'platforms/android-35/android.jar'),
    [string]$KeyStore = (Join-Path $env:USERPROFILE '.android/debug.keystore'),
    [switch]$Release,
    [string]$KeyAlias = 'bookmarkisle',
    [string]$Destination = (Join-Path $PSScriptRoot 'BookmarkIsle-1.3.apk')
)
$ErrorActionPreference = 'Stop'
function Run-Tool([string]$Executable, [string[]]$Arguments) {
    & $Executable @Arguments
    if ($LASTEXITCODE -ne 0) { throw "$Executable returned $LASTEXITCODE" }
}
$sourceDir = Join-Path $PSScriptRoot 'app/src/main'
$stage = Join-Path $env:TEMP ('isle-build-' + [guid]::NewGuid().ToString('N'))
$classes = Join-Path $stage 'classes'
$dex = Join-Path $stage 'dex'
New-Item -ItemType Directory $classes,$dex -Force | Out-Null
$java = Join-Path $Jdk 'bin/java.exe'
$manifestFile = Join-Path $stage 'AndroidManifest.xml'
[xml]$manifest = Get-Content -Raw -Encoding UTF8 (Join-Path $sourceDir 'AndroidManifest.xml')
$manifest.manifest.SetAttribute('package', 'cn.shuqiandao.app')
$manifest.Save($manifestFile)
$resources = Join-Path $stage 'resources.zip'
$unsigned = Join-Path $stage 'app-unsigned.apk'
Run-Tool "$BuildTools/aapt2.exe" @('compile','--dir',"$sourceDir/res",'-o',$resources)
Run-Tool "$BuildTools/aapt2.exe" @('link','--java',$classes,'-o',$unsigned,'--manifest',$manifestFile,'-I',$AndroidJar,'-A',"$sourceDir/assets",'--min-sdk-version','26','--target-sdk-version','35','--version-code','4','--version-name','1.3',$resources)
$javaSources = @(Get-ChildItem -Path "$sourceDir/java",$classes -Recurse -Filter "*.java" -File | ForEach-Object FullName)
Run-Tool "$Jdk/bin/javac.exe" (@('-encoding','UTF-8','-source','8','-target','8','-bootclasspath',"$AndroidJar;$BuildTools/core-lambda-stubs.jar",'-d',$classes) + $javaSources)
$compiled = Join-Path $stage 'classes.jar'
Run-Tool "$Jdk/bin/jar.exe" @('cf',$compiled,'-C',$classes,'.')
Run-Tool $java @('-cp',"$BuildTools/lib/d8.jar",'com.android.tools.r8.D8','--min-api','26','--lib',$AndroidJar,'--output',$dex,$compiled)
Run-Tool "$Jdk/bin/jar.exe" @('uf',$unsigned,'-C',$dex,'classes.dex')
$aligned = Join-Path $stage 'aligned.apk'
Run-Tool "$BuildTools/zipalign.exe" @('-f','4',$unsigned,$aligned)
if ($Release) {
    if (!$PSBoundParameters.ContainsKey('KeyStore') -or !(Test-Path -LiteralPath $KeyStore) -or !$env:ISLE_SIGN_PASSWORD) {
        throw 'Specify your release KeyStore and set ISLE_SIGN_PASSWORD in this process.'
    }
    $passwordSource = 'env:ISLE_SIGN_PASSWORD'
} else {
    $KeyAlias = 'androiddebugkey'
    $passwordSource = 'pass:android'
}
if (!$Release -and !(Test-Path -LiteralPath $KeyStore)) {
    New-Item -ItemType Directory -Force (Split-Path $KeyStore) | Out-Null
    Run-Tool "$Jdk/bin/keytool.exe" @('-genkeypair','-keystore',$KeyStore,'-storepass','android','-alias','androiddebugkey','-keypass','android','-keyalg','RSA','-keysize','2048','-validity','10000','-dname','CN=Android Debug,O=Android,C=US')
}
Run-Tool $java @('-jar',"$BuildTools/lib/apksigner.jar",'sign','--ks',$KeyStore,'--ks-key-alias',$KeyAlias,'--ks-pass',$passwordSource,'--key-pass',$passwordSource,'--v4-signing-enabled','false','--out',$Destination,$aligned)
Run-Tool $java @('-jar',"$BuildTools/lib/apksigner.jar",'verify','--verbose',$Destination)
Run-Tool "$BuildTools/zipalign.exe" @('-c','4',$Destination)
Write-Host "APK: $Destination"






