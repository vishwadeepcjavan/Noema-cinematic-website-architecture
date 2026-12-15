param(
  [string]$Path,
  [int]$Left,
  [int]$Top,
  [int]$Width,
  [int]$Height,
  [string]$Label = ""
)
Add-Type -AssemblyName System.Drawing
$img = [System.Drawing.Bitmap]::FromFile((Resolve-Path $Path))
$endX = [Math]::Min($Left + $Width, $img.Width)
$endY = [Math]::Min($Top + $Height, $img.Height)
$count = 0
$sumL = 0.0
$sumS = 0.0
$sumSq = 0.0
$clip = 0
$crush = 0
$lumas = New-Object System.Collections.Generic.List[double]
for ($py = $Top; $py -lt $endY; $py++) {
  for ($px = $Left; $px -lt $endX; $px++) {
    $c = $img.GetPixel($px, $py)
    $r = $c.R / 255.0; $g = $c.G / 255.0; $b = $c.B / 255.0
    $l = 0.2126 * $r + 0.7152 * $g + 0.0722 * $b
    $mx = [Math]::Max($r, [Math]::Max($g, $b))
    $mn = [Math]::Min($r, [Math]::Min($g, $b))
    $s = 0.0
    if ($mx -gt 0) { $s = ($mx - $mn) / $mx }
    if ($l -gt 0.95) { $clip++ }
    if ($l -lt 0.02) { $crush++ }
    $sumL += $l; $sumS += $s; $sumSq += $l * $l
    $lumas.Add($l)
    $count++
  }
}
$img.Dispose()
if ($count -eq 0) { return }
$mean = $sumL / $count
$meanS = $sumS / $count
$sd = [Math]::Sqrt([Math]::Max(0, ($sumSq / $count) - ($mean * $mean)))
$lumas.Sort()
function Pct($list, $p) { $list[[Math]::Min($list.Count - 1, [int][Math]::Floor($list.Count * $p))] }
[pscustomobject]@{
  Label     = $Label
  File      = (Split-Path $Path -Leaf)
  Region    = "$Left,$Top ${Width}x${Height}"
  MeanLuma  = [Math]::Round($mean, 4)
  MeanSat   = [Math]::Round($meanS, 4)
  StdDev    = [Math]::Round($sd, 4)
  P50       = [Math]::Round((Pct $lumas 0.50), 4)
  P90       = [Math]::Round((Pct $lumas 0.90), 4)
  P99       = [Math]::Round((Pct $lumas 0.99), 4)
  Max       = [Math]::Round($lumas[$lumas.Count - 1], 4)
  ClipPct   = [Math]::Round(100.0 * $clip / $count, 2)
  CrushPct  = [Math]::Round(100.0 * $crush / $count, 2)
}
