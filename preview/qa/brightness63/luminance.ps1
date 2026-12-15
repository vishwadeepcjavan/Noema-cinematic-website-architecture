param(
  [string]$Dir = "preview\qa\brightness",
  [string]$Pattern = "*.png"
)
Add-Type -AssemblyName System.Drawing

function Get-ImageStats([string]$Path) {
  $img = [System.Drawing.Bitmap]::FromFile((Resolve-Path $Path))
  $step = 3
  $sumL = 0.0
  $sumLin = 0.0
  $sumSq = 0.0
  $count = 0
  $lumas = New-Object System.Collections.Generic.List[double]
  for ($y = 0; $y -lt $img.Height; $y += $step) {
    for ($x = 0; $x -lt $img.Width; $x += $step) {
      $c = $img.GetPixel($x, $y)
      $r = $c.R / 255.0; $g = $c.G / 255.0; $b = $c.B / 255.0
      $l = 0.2126 * $r + 0.7152 * $g + 0.0722 * $b
      $rl = $r; $gl = $g; $bl = $b
      if ($rl -le 0.04045) { $rl = $rl / 12.92 } else { $rl = [Math]::Pow(($rl + 0.055) / 1.055, 2.4) }
      if ($gl -le 0.04045) { $gl = $gl / 12.92 } else { $gl = [Math]::Pow(($gl + 0.055) / 1.055, 2.4) }
      if ($bl -le 0.04045) { $bl = $bl / 12.92 } else { $bl = [Math]::Pow(($bl + 0.055) / 1.055, 2.4) }
      $lin = 0.2126 * $rl + 0.7152 * $gl + 0.0722 * $bl
      $sumL += $l
      $sumLin += $lin
      $sumSq += ($l * $l)
      $lumas.Add($l)
      $count++
    }
  }
  $w = $img.Width; $h = $img.Height
  $img.Dispose()
  if ($count -eq 0) { return $null }
  $mean = $sumL / $count
  $variance = [Math]::Max(0, ($sumSq / $count) - ($mean * $mean))
  $sd = [Math]::Sqrt($variance)
  $lumas.Sort()
  $p05 = $lumas[[int]([Math]::Floor($count * 0.05))]
  $p50 = $lumas[[int]([Math]::Floor($count * 0.50))]
  $p95 = $lumas[[int]([Math]::Min($count - 1, [Math]::Floor($count * 0.95)))]
  $meanLin = $sumLin / $count
  # Contrast approximation: p95 vs p05 relative luminance using linearized approximation via sRGB values.
  $l1 = [Math]::Pow(($p95 + 0.055) / 1.055, 2.4)
  $l2 = [Math]::Pow(($p05 + 0.055) / 1.055, 2.4)
  $cr = ($l1 + 0.05) / ($l2 + 0.05)
  [pscustomobject]@{
    File      = (Split-Path $Path -Leaf)
    W         = $w
    H         = $h
    MeanLuma  = [Math]::Round($mean, 4)
    MeanLin   = [Math]::Round($meanLin, 4)
    StdDev    = [Math]::Round($sd, 4)
    P05       = [Math]::Round($p05, 4)
    P50       = [Math]::Round($p50, 4)
    P95       = [Math]::Round($p95, 4)
    P95_P05_CR = [Math]::Round($cr, 2)
  }
}

Get-ChildItem -Path $Dir -Filter $Pattern | Sort-Object Name | ForEach-Object {
  Get-ImageStats $_.FullName
} | Format-Table -AutoSize
