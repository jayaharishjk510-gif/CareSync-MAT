param(
    [string]$OutDir = "$PSScriptRoot\audio"
)

New-Item -ItemType Directory -Path $OutDir -Force | Out-Null
Add-Type -AssemblyName System.Speech

# Narrative cues paced calmly across 60 seconds ("not fast explanation")
$cues = @(
    @{ id = "hook";     startMs = 700;   rate = -1; text = "One missed pill seems harmless. Until tomorrow." },
    @{ id = "act1_a";   startMs = 7200;  rate = -1; text = "Complex schedules confuse patients. Before food? Or after?" },
    @{ id = "act1_b";   startMs = 14900; rate = -1; text = "And family caregivers are left guessing from miles away." },
    @{ id = "act2";     startMs = 20400; rate = -1; text = "Meet CareSync. Clarity for patients, telemetry for families." },
    @{ id = "act3_a";   startMs = 27600; rate = -1; text = "Color-coded Before and After Food schedules guide every dose." },
    @{ id = "act3_b";   startMs = 34400; rate = -1; text = "Smart alarms chime on time. One tap logs the pill and updates stock." },
    @{ id = "act4";     startMs = 42600; rate = -1; text = "Scan one QR code to link caregiver and patient with zero duplicates." },
    @{ id = "act5";     startMs = 50800; rate = -1; text = "Real-time peace of mind, right on schedule. Try CareSync today." }
)

function Get-WavDurationMs([string]$path) {
    $bytes = [System.IO.File]::ReadAllBytes($path)
    $byteRate = [BitConverter]::ToInt32($bytes, 28)
    $pos = 12
    while ($pos + 8 -le $bytes.Length) {
        $chunkId = [System.Text.Encoding]::ASCII.GetString($bytes, $pos, 4)
        $chunkSize = [BitConverter]::ToInt32($bytes, $pos + 4)
        if ($chunkId -eq "data") {
            return [int](($chunkSize / $byteRate) * 1000)
        }
        $pos += 8 + $chunkSize + ($chunkSize % 2)
    }
    return 3000
}

$allWords = @()
$cueMetadata = @()

foreach ($cue in $cues) {
    $wavPath = Join-Path $OutDir "$($cue.id).wav"
    $synth = New-Object System.Speech.Synthesis.SpeechSynthesizer
    try {
        $voices = $synth.GetInstalledVoices() | Where-Object { $_.Enabled }
        $david = $voices | Where-Object { $_.VoiceInfo.Name -like "*David*" } | Select-Object -First 1
        if ($david) { $synth.SelectVoice($david.VoiceInfo.Name) }
        $synth.Rate = $cue.rate
        $synth.Volume = 100
        $synth.SetOutputToWaveFile($wavPath)

        $script:currentWords = [System.Collections.Generic.List[object]]::new()
        $cueStart = $cue.startMs

        $handler = [System.EventHandler[System.Speech.Synthesis.SpeakProgressEventArgs]]{
            param($sender, $e)
            $absMs = $cueStart + [int]$e.AudioPosition.TotalMilliseconds
            $script:currentWords.Add([PSCustomObject]@{
                word = $e.Text
                startMs = $absMs
                charPos = $e.CharacterPosition
                charLen = $e.CharacterCount
                cueId = $cue.id
            })
        }

        $synth.add_SpeakProgress($handler)
        $synth.Speak($cue.text)
        $synth.SetOutputToNull()

        $durMs = Get-WavDurationMs $wavPath

        for ($i = 0; $i -lt $script:currentWords.Count; $i++) {
            $w = $script:currentWords[$i]
            $nextStart = if ($i + 1 -lt $script:currentWords.Count) { $script:currentWords[$i + 1].startMs } else { $cueStart + $durMs }
            $allWords += [PSCustomObject]@{
                cueId = $w.cueId
                word = $w.word
                startMs = $w.startMs
                endMs = $nextStart
            }
        }

        $cueMetadata += [PSCustomObject]@{
            id = $cue.id
            startMs = $cueStart
            durationMs = $durMs
            endMs = $cueStart + $durMs
            wavFile = "$($cue.id).wav"
            text = $cue.text
        }
    }
    finally {
        $synth.Dispose()
    }
}

$outputObj = [PSCustomObject]@{
    totalDurationMs = 60000
    cues = $cueMetadata
    words = $allWords
}

$jsonPath = Join-Path $OutDir "voiceover_timings.json"
$outputObj | ConvertTo-Json -Depth 5 | Set-Content -Path $jsonPath -Encoding UTF8
Write-Host "Generated $($cueMetadata.Count) voiceover cues and $($allWords.Count) word timestamps."
$cueMetadata | ForEach-Object { Write-Host ("  [{0,5}ms -> {1,5}ms] ({2,4}ms): {3}" -f $_.startMs, $_.endMs, $_.durationMs, $_.text) }
