param(
  [string]$Dir = "preview\qa\brightness63",
  [string]$Pattern = "after-*.png"
)
Add-Type -AssemblyName System.Drawing

$rows = @()
Get-ChildItem -Path $Dir -Filter $Pattern | Sort-Object Name | ForEach-Object {
  $path = $_.FullName
  $img = [System.Drawing.Bitmap]::FromFile($path)
  $w = $img.Width; $h = $img.Height
  $count = 0; $clip = 0; $crush = 0; $sum = 0.0
  for ($y = 0; $y -lt $h; $y += 2) {
    for ($x = 0; $x -lt $w; $x += 2) {
      $c = $img.GetPixel($x, $y)
      $l = (0.2126 * $c.R + 0.7152 * $c.G + 0.0722 * $c.B) / 255.0
      if ($l -gt 0.95) { $clip++ }
      if ($l -lt 0.02) { $crush++ }
      $sum += $l
      $count++
    }
  }
  $img.Dispose()
  $rows += [pscustomobject]@{
    File     = $_.Name
    W        = $w
    H        = $h
    MeanLuma = [Math]::Round($sum / $count, 4)
    ClipPct  = [Math]::Round(100.0 * $clip / $count, 3)
    CrushPct = [Math]::Round(100.0 * $crush / $count, 3)
  }
}
$rows | Format-Table -AutoSize
