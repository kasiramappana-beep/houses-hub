Add-Type -AssemblyName System.Drawing

function Generate-AppIcon {
    param(
        [string]$TargetFile,
        [int]$Dimension = 1024
    )

    $bmp = New-Object System.Drawing.Bitmap($Dimension, $Dimension, [System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
    $g = [System.Drawing.Graphics]::FromImage($bmp)
    
    # Highest quality antialiasing and smoothing
    $g.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::AntiAlias
    $g.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
    $g.PixelOffsetMode = [System.Drawing.Drawing2D.PixelOffsetMode]::HighQuality
    $g.CompositingQuality = [System.Drawing.Drawing2D.CompositingQuality]::HighQuality

    # Transparent background (no white background)
    $g.Clear([System.Drawing.Color]::Transparent)

    # Scale calculation
    # ViewBox is 0 0 24 24
    # Padding: 16% on each side so the icon sits comfortably centered
    $pad = $Dimension * 0.16
    $drawArea = $Dimension - (2.0 * $pad)
    $s = $drawArea / 24.0

    # Coordinate mapping helpers
    $mapX = { param([float]$v) return [float]($pad + ($v * $s)) }
    $mapY = { param([float]$v) return [float]($pad + ($v * $s)) }

    # Royal Blue Color matching arrival animation: #2563eb
    $blueColor = [System.Drawing.Color]::FromArgb(255, 37, 99, 235)
    $strokeWidth = [float](1.85 * $s)

    $pen = New-Object System.Drawing.Pen($blueColor, $strokeWidth)
    $pen.StartCap = [System.Drawing.Drawing2D.LineCap]::Round
    $pen.EndCap = [System.Drawing.Drawing2D.LineCap]::Round
    $pen.LineJoin = [System.Drawing.Drawing2D.LineJoin]::Round

    # House outer path: M3 9 l9-7 9 7 v11 a2 2 0 0 1 -2 2 H5 a2 2 0 0 1 -2-2 z
    $housePath = New-Object System.Drawing.Drawing2D.GraphicsPath

    $x3 = & $mapX 3.0
    $y9 = & $mapY 9.0
    $x12 = & $mapX 12.0
    $y2 = & $mapY 2.0
    $x21 = & $mapX 21.0
    $y20 = & $mapY 20.0
    $x19 = & $mapX 19.0
    $y22 = & $mapY 22.0
    $x5 = & $mapX 5.0
    $x17 = & $mapX 17.0
    $y18 = & $mapY 18.0
    $rArc = [float](4.0 * $s)

    # 1. Left roof eave to peak: (3,9) -> (12,2)
    $housePath.AddLine($x3, $y9, $x12, $y2)

    # 2. Peak to right roof eave: (12,2) -> (21,9)
    $housePath.AddLine($x12, $y2, $x21, $y9)

    # 3. Right wall: (21,9) -> (21,20)
    $housePath.AddLine($x21, $y9, $x21, $y20)

    # 4. Bottom-right arc: corner from (21,20) to (19,22), center at (19,20), radius 2
    # Bounding box of circle: x = 17, y = 18, width = 4, height = 4
    $housePath.AddArc($x17, $y18, $rArc, $rArc, [float]0.0, [float]90.0)

    # 5. Bottom edge: (19,22) -> (5,22)
    $housePath.AddLine($x19, $y22, $x5, $y22)

    # 6. Bottom-left arc: corner from (5,22) to (3,20), center at (5,20), radius 2
    # Bounding box of circle: x = 3, y = 18, width = 4, height = 4
    $housePath.AddArc($x3, $y18, $rArc, $rArc, [float]90.0, [float]90.0)

    # 7. Left wall: (3,20) -> (3,9)
    $housePath.AddLine($x3, $y20, $x3, $y9)

    $housePath.CloseFigure()
    $g.DrawPath($pen, $housePath)

    # Door polyline: 9,22 -> 9,12 -> 15,12 -> 15,22
    $x9 = & $mapX 9.0
    $y12 = & $mapY 12.0
    $x15 = & $mapX 15.0

    $doorPath = New-Object System.Drawing.Drawing2D.GraphicsPath
    $doorPath.AddLine($x9, $y22, $x9, $y12)
    $doorPath.AddLine($x9, $y12, $x15, $y12)
    $doorPath.AddLine($x15, $y12, $x15, $y22)
    $g.DrawPath($pen, $doorPath)

    # Ensure full output directory exists
    $fullPath = [System.IO.Path]::GetFullPath($TargetFile)
    $parentDir = [System.IO.Path]::GetDirectoryName($fullPath)
    if (-not (Test-Path $parentDir)) {
        [System.IO.Directory]::CreateDirectory($parentDir) | Out-Null
    }

    # Save file based on extension
    if ($fullPath.EndsWith(".ico", [System.StringComparison]::OrdinalIgnoreCase)) {
        $hIcon = $bmp.GetHicon()
        $ico = [System.Drawing.Icon]::FromHandle($hIcon)
        $fileStream = New-Object System.IO.FileStream($fullPath, [System.IO.FileMode]::Create)
        $ico.Save($fileStream)
        $fileStream.Close()
        $ico.Dispose()
    }
    else {
        $bmp.Save($fullPath, [System.Drawing.Imaging.ImageFormat]::Png)
    }

    # Clean up resources
    $doorPath.Dispose()
    $housePath.Dispose()
    $pen.Dispose()
    $g.Dispose()
    $bmp.Dispose()

    Write-Output "Successfully generated: $TargetFile ($Dimension x $Dimension)"
}

Generate-AppIcon -TargetFile "public/icon.png" -Dimension 512
Generate-AppIcon -TargetFile "public/apple-icon.png" -Dimension 180
Generate-AppIcon -TargetFile "public/favicon.ico" -Dimension 64
