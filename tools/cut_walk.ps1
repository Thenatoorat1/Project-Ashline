# Cuts 8-direction walk sprite sheets (2 rows x 4 cells, magenta #FF00FF background)
# into transparent, aligned strips: one PNG per direction, 8 frames in a row.
# Usage: powershell -File tools\cut_walk.ps1 <srcDir> <outDir> [prefix]
# Expects <srcDir>\<prefix>_<DIR>.png for DIR in S SW W NW N NE E SE.
param([string]$src, [string]$out, [string]$prefix = "ranger_walk")
Add-Type -AssemblyName System.Drawing
Add-Type -ReferencedAssemblies System.Drawing -TypeDefinition @"
using System; using System.Drawing; using System.Drawing.Imaging; using System.Runtime.InteropServices;
public static class Keyer {
  // returns ARGB pixels with magenta keyed out and despilled
  public static int[] Key(Bitmap bmp) {
    var r = new Rectangle(0,0,bmp.Width,bmp.Height);
    var d = bmp.LockBits(r, ImageLockMode.ReadOnly, PixelFormat.Format32bppArgb);
    int n = bmp.Width*bmp.Height; var px = new int[n];
    Marshal.Copy(d.Scan0, px, 0, n); bmp.UnlockBits(d);
    for (int i=0;i<n;i++){
      int c=px[i]; int R=(c>>16)&255, G=(c>>8)&255, B=c&255;
      int mag=Math.Min(R,B)-G; int a=255;
      if (mag>90 && Math.Abs(R-B)<90) a=0;
      else if (mag>40) a=(int)(255*(1-(mag-40)/50.0));
      if (mag>0){ R-=mag; B-=mag; if(R<0)R=0; if(B<0)B=0; }
      if (B>G) B=G; // magenta spill: character palette is warm browns, blue never exceeds green
      px[i]=(a<<24)|(R<<16)|(G<<8)|B;
    }
    return px;
  }
  // bbox (minx,miny,maxx,maxy) and mass-center x of opaque pixels inside a cell; ignores sparse rows/cols
  public static int[] Box(int[] px,int W,int x0,int y0,int cw,int ch){
    int[] cols=new int[cw], rows=new int[ch]; long sx=0, cnt=0;
    for(int y=0;y<ch;y++)for(int x=0;x<cw;x++){ int a=(px[(y0+y)*W+x0+x]>>24)&255; if(a>128){cols[x]++;rows[y]++;sx+=x;cnt++;} }
    int minx=0,maxx=cw-1,miny=0,maxy=ch-1;
    while(minx<cw-1&&cols[minx]<3)minx++; while(maxx>0&&cols[maxx]<3)maxx--;
    while(miny<ch-1&&rows[miny]<3)miny++; while(maxy>0&&rows[maxy]<3)maxy--;
    return new int[]{minx,miny,maxx,maxy,(int)(cnt>0?sx/cnt:cw/2)};
  }
}
"@
$dirs = "S","SW","W","NW","N","NE","E","SE"
New-Item -ItemType Directory -Force $out | Out-Null
$data = @{}; $maxL=0; $maxR=0; $maxH=0
foreach ($d in $dirs) {
  $bmp = New-Object System.Drawing.Bitmap (Join-Path $src "${prefix}_$d.png")
  $W=$bmp.Width; $H=$bmp.Height; $cw=[int]($W/4); $ch=[int]($H/2)
  $px = [Keyer]::Key($bmp); $bmp.Dispose()
  $frames=@()
  for ($k=0;$k -lt 8;$k++){
    $x0=($k%4)*$cw; $y0=[math]::Floor($k/4)*$ch
    $b=[Keyer]::Box($px,$W,$x0,$y0,$cw,$ch)
    $frames += ,@($x0,$y0,$b)
    $maxL=[math]::Max($maxL,$b[4]-$b[0]); $maxR=[math]::Max($maxR,$b[2]-$b[4]); $maxH=[math]::Max($maxH,$b[3]-$b[1])
  }
  $data[$d]=@{px=$px;W=$W;H=$H;frames=$frames}
}
$pad=4; $fw=$maxL+$maxR+1+2*$pad; $fh=$maxH+1+2*$pad
foreach ($d in $dirs) {
  $e=$data[$d]; $sheet = New-Object System.Drawing.Bitmap ($fw*8),$fh,([System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
  $full = New-Object System.Drawing.Bitmap $e.W,$e.H,([System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
  $rect = New-Object System.Drawing.Rectangle 0,0,$e.W,$e.H
  $bd=$full.LockBits($rect,'WriteOnly','Format32bppArgb'); [System.Runtime.InteropServices.Marshal]::Copy($e.px,0,$bd.Scan0,$e.px.Length); $full.UnlockBits($bd)
  $g=[System.Drawing.Graphics]::FromImage($sheet); $g.CompositingMode='SourceCopy'
  for ($k=0;$k -lt 8;$k++){
    $x0,$y0,$b = $e.frames[$k]
    $sw=$b[2]-$b[0]+1; $sh=$b[3]-$b[1]+1
    $srcR = New-Object System.Drawing.Rectangle ($x0+$b[0]),($y0+$b[1]),$sw,$sh
    $dx = $k*$fw + $pad + $maxL - ($b[4]-$b[0])   # align mass centers
    $dy = $fh - $pad - $sh                          # feet on common baseline
    $dstR = New-Object System.Drawing.Rectangle $dx,$dy,$sw,$sh
    $g.DrawImage($full,$dstR,$srcR,'Pixel')
  }
  $g.Dispose(); $full.Dispose()
  $sheet.Save((Join-Path $out "${prefix}_$d.png"),[System.Drawing.Imaging.ImageFormat]::Png); $sheet.Dispose()
}
"frame ${fw}x${fh}, 8 frames per strip, directions: $($dirs -join ',')"
