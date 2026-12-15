param(
  [string]$Path,
  [int]$Bands = 12
)
Add-Type -AssemblyName System.Drawing
$img = [System.Drawing.Bitmap]::FromFile((Resolve-Path $Path))
$w = $img.Width; $h = $img.Height
$bandH = [Math]::Floor($h / $Bands)
$rows = @()
for ($b = 0; $b -lt $Bands; $b++) {
  $y0 = $b * $bandH
  $y1 = if ($b -eq $Bands - 1) { $h - 1 } else { $y0 + $bandH - 1 }
  $sum = 0.0; $sum2 = 0.0; $n = 0; $edges = 0; $clip = 0
  for ($y = $y0; $y -le $y1; $y += 2) {
    $prev = $null
    for ($x = 0; $x -lt $w; $x += 2) {
      $c = $img.GetPixel($x, $y)
      $l = (0.2126 * $c.R + 0.7152 * $c.G + 0.0722 * $c.B) / 255.0
      $sum += $l; $sum2 += $l * $l; $n++
      if ($l -gt 0.96) { $clip++ }
      if ($null -ne $prev -and [Math]::Abs($l - $prev) -gt 0.12) { $edges++ }
      $prev = $l
    }
  }
  $mean = $sum / $n
  $var = [Math]::Max(($sum2 / $n) - ($mean * $mean), 0)
  $rows += [pscustomobject]@{
    Band = $b
    Y0 = $y0
    Y1 = $y1
    Mean = [Math]::Round($mean, 3)
    Std = [Math]::Round([Math]::Sqrt($var), 3)
    EdgePct = [Math]::Round(100.0 * $edges / ($n / [Math]::Max(1,$w/2)), 1)
    ClipPct = [Math]::Round(100.0 * $clip / $n, 2)
  }
}
$img.Dispose()
"FILE: $Path  ($w x $h)"
$rows | Format-Table -AutoSize
