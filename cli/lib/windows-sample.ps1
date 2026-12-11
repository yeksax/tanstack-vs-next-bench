# Uma consulta por amostra, sem iniciar outro PowerShell durante o teste.
$ErrorActionPreference = 'Stop'
$fields = 'ProcessId', 'ParentProcessId', 'WorkingSetSize', 'KernelModeTime', 'UserModeTime'
while ($null -ne ($line = [Console]::ReadLine())) {
    $root = [uint32]$line
    $children = @{}
    $server = $null
    foreach ($proc in Get-CimInstance -ClassName Win32_Process -Property $fields) {
        if ($proc.ProcessId -eq $root) { $server = $proc }
        $parent = $proc.ParentProcessId
        if (!$children.ContainsKey($parent)) { $children[$parent] = [System.Collections.Generic.List[object]]::new() }
        $children[$parent].Add($proc)
    }
    if ($null -eq $server) { throw 'Servidor indisponível' }

    $queue = [System.Collections.Queue]::new()
    $queue.Enqueue($server)
    $bytes = 0L
    $ticks = 0L
    while ($queue.Count -gt 0) {
        $proc = $queue.Dequeue()
        $bytes += $proc.WorkingSetSize
        $ticks += $proc.KernelModeTime + $proc.UserModeTime
        foreach ($child in $children[$proc.ProcessId]) { $queue.Enqueue($child) }
        $children.Remove($proc.ProcessId)
    }
    # Inteiros para que o separador decimal do Windows não altere a leitura.
    [Console]::WriteLine(('{0} {1}' -f $bytes, $ticks))
}
