# Converte um WAV em MP3 mono com o codificador do próprio Windows.
param([string]$De, [string]$Para, [int]$Hz = 44100, [int]$Kbps = 96)
Add-Type -AssemblyName System.Runtime.WindowsRuntime
$null = [Windows.Storage.StorageFile, Windows.Storage, ContentType = WindowsRuntime]
$null = [Windows.Media.Transcoding.MediaTranscoder, Windows.Media, ContentType = WindowsRuntime]
$null = [Windows.Media.MediaProperties.MediaEncodingProfile, Windows.Media, ContentType = WindowsRuntime]
$ext = [System.WindowsRuntimeSystemExtensions].GetMethods()
$op = $ext | Where-Object { $_.Name -eq 'AsTask' -and $_.GetParameters().Count -eq 1 -and $_.GetParameters()[0].ParameterType.Name -eq 'IAsyncOperation`1' } | Select-Object -First 1
$run = $ext | Where-Object { $_.Name -eq 'AsTask' -and $_.GetParameters().Count -eq 1 -and $_.GetParameters()[0].ParameterType.Name -eq 'IAsyncActionWithProgress`1' } | Select-Object -First 1
function Wait-Op($o, $t) { $k = $op.MakeGenericMethod($t).Invoke($null, @($o)); $k.Wait(); $k.Result }
$from = Wait-Op ([Windows.Storage.StorageFile]::GetFileFromPathAsync($De)) ([Windows.Storage.StorageFile])
$dir = Wait-Op ([Windows.Storage.StorageFolder]::GetFolderFromPathAsync((Split-Path $Para))) ([Windows.Storage.StorageFolder])
$to = Wait-Op ($dir.CreateFileAsync((Split-Path $Para -Leaf), [Windows.Storage.CreationCollisionOption]::ReplaceExisting)) ([Windows.Storage.StorageFile])
$p = [Windows.Media.MediaProperties.MediaEncodingProfile]::CreateMp3([Windows.Media.MediaProperties.AudioEncodingQuality]::High)
$p.Audio = [Windows.Media.MediaProperties.AudioEncodingProperties]::CreateMp3($Hz, 1, $Kbps * 1000)
$t = New-Object Windows.Media.Transcoding.MediaTranscoder
$ready = Wait-Op ($t.PrepareFileTranscodeAsync($from, $to, $p)) ([Windows.Media.Transcoding.PrepareTranscodeResult])
if (-not $ready.CanTranscode) { throw "Sem conversao: $($ready.FailureReason)" }
$run.MakeGenericMethod([double]).Invoke($null, @($ready.TranscodeAsync())).Wait()
(Get-Item $Para).Length
