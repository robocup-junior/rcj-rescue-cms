declare const competitionId:string,leagueId:string;
interface ScheduleNamed {_id:string;name:string;parent?:string}
interface AdminRun {_id:string;team:TeamSummary;round:ScheduleNamed;field:ScheduleNamed;startTime:number;adjustment:number|string;checked?:boolean}
interface AddRun {round?:ScheduleNamed;team?:TeamSummary;field?:ScheduleNamed;map?:ScheduleNamed;normalizationGroup?:string}
interface SheetDateSettings {competitionId:string;league:CompetitionLeague;scoreSheetStartDateTime:Date;scoreSheetEndDateTime:Date;startDateOptions:{showWeeks:boolean}}
interface RunScope extends angular.IScope,SheetDateSettings {runsReadFinished:boolean;showAddRun:boolean;showFilter:boolean;showTeam:boolean;competition:CompetitionSummary;topComment?:string;teams:TeamSummary[];rounds:ScheduleNamed[];fields:ScheduleNamed[];maps:Record<string,ScheduleNamed>;run?:AddRun;runs:AdminRun[];allChecked:boolean;editMode:boolean;Rrounds:Record<string,boolean>;Rfields:Record<string,boolean>;teamName:string;teamCode:string;format:string;startTime:Date;startDate:Date;startDatePopup:{opened:boolean};scoreSheetStartDatePopup:{opened:boolean};scoreSheetEndDatePopup:{opened:boolean};range(n:number):number[];addRun():void;toggleAll():void;selectAll():void;removeSelectedRun():void;removeRun(runIds:string):Promise<void>;statusReset(runIds:string):Promise<void>;toggleEdit():void;list_filter(value:AdminRun,index?:number,array?:AdminRun[]):number|boolean;go_sign(runid:string):void;go_scoreSheet2(runId:string):void;go_judge(runid:string):void;go_input(runid:string):void;statusColor(status:number):string;go(path:string):void;openStartDate():void;updateStartTime():void;openScoreSheetStartDate():void;openScoreSheetEndDate():void;openScoreSheetModal():void;go_scoreSheetInTimeRange2():void;exportScheduleXlsx():void;total(lops:number[]):number}
interface SheetModalScope extends angular.IScope,SheetDateSettings {scoreSheetStartDatePopup:{opened:boolean};scoreSheetEndDatePopup:{opened:boolean};openScoreSheetStartDate():void;openScoreSheetEndDate():void;ok():void;cancel():void}
declare const io:(options:{transports:string[]})=>{connect(origin:string):BrowserSocket};
declare const ExcelJS:{Workbook:new()=>{addWorksheet(name:string):{getColumn(col:number):{width:number};addRow(values:string[]):{alignment:{vertical:string;horizontal:string}}};xlsx:{writeBuffer():Promise<ArrayBuffer>}}};
var socket:BrowserSocket;
var app = angular.module("RunAdmin", ['ngTouch','ngAnimate', 'ui.bootstrap', 'ui.bootstrap.datetimepicker', 'pascalprecht.translate', 'ngCookies', 'ngFileUpload']);
app.controller('RunAdminController', ['$scope', '$http', '$log', '$location', 'Upload', '$uibModal', function ($scope: RunScope, $http: angular.IHttpService, $log: angular.ILogService, $location: angular.ILocationService, Upload: angular.angularFileUpload.IUploadService, $uibModal: angular.ui.bootstrap.IModalService) {
        $scope.runsReadFinished = false;
        $scope.showAddRun = false;
        $scope.showFilter = false;
        $scope.competitionId = competitionId
        $scope.showTeam = true;

        $http.get<CompetitionSummary>(`/api/competitions/${competitionId}`).then(function (response) {
            $scope.competition = response.data
            $scope.topComment = $scope.competition.name;
            $scope.league = response.data.leagues.find((l) => l.league == leagueId)!;
            launchSocketIo();
            updateRunList();

            $http.get<TeamSummary[]>(`/api/competitions/${competitionId}/${leagueId}/teams`).then(function (response) {
                $scope.teams = response.data
            })
    
            $http.get<ScheduleNamed[]>(`/api/competitions/${competitionId}/rounds`).then(function (response) {
                $scope.rounds = response.data
            })
    
            $http.get<ScheduleNamed[]>(`/api/competitions/${competitionId}/fields`).then(function (response) {
                $scope.fields = response.data
            })
    
            if ($scope.league.type != 'simulation') {
                $http.get<ScheduleNamed[]>(`/api/competitions/${competitionId}/${leagueId}/maps`).then(function (response) {
                    $scope.maps = {}
                    for (let i = 0; i < response.data.length; i++) {
                        if (!response.data[i].parent) {
                            $scope.maps[i] = response.data[i]
                        }
                    }
                })
            }
        })

        var runListTimer:ReturnType<typeof setTimeout>|null = null;
        var runListChanged = false;

        var timeOffset = new Date().getTimezoneOffset() * -1;

        function timerUpdateRunList() {
            if (runListChanged) {
                updateRunList();
                runListChanged = false;
                runListTimer = setTimeout(timerUpdateRunList, 1000 * 15);
            } else {
                runListTimer = null
            }
        }

        function launchSocketIo() {
            // launch socket.io
            socket = io({
                transports: ['websocket']
            }).connect(window.location.origin)
            socket.on('connect', function () {
                socket.emit('subscribe', `runs/${$scope.league.type}/${competitionId}`)
            })
            socket.on('changed', function () {
                runListChanged = true;
                if (runListTimer == null) {
                    updateRunList();
                    runListChanged = false;
                    runListTimer = setTimeout(timerUpdateRunList, 1000 * 15)
                }
            })
        }
        
        $scope.range = function (n) {
            const arr:number[] = [];
            for (var i = 0; i < n; i++) {
                arr.push(i);
            }
            return arr;
        }

        $scope.addRun = function () {
            if ($scope.run === undefined ||
                $scope.run.round === undefined ||
                $scope.run.team === undefined ||
                ($scope.run.map === undefined && $scope.league.type != 'simulation') ||
                $scope.run.field === undefined) {
                return
            }

            var run:{round:string;team:string;field:string;competition:string;startTime:number;normalizationGroup?:string;map?:string} = {
                round: $scope.run.round._id,
                team: $scope.run.team._id,
                field: $scope.run.field._id,
                competition: competitionId,
                startTime: $scope.startTime.getTime(),
                normalizationGroup: $scope.run.normalizationGroup
            }

            if ($scope.league.type != 'simulation') {
                run['map'] = $scope.run.map!._id
            }

            $http.post(`/api/runs/${$scope.league.type}`, run).then(function (response) {
                updateRunList()
            }, function (error: BrowserHttpError) {
                console.log(error)
                swal("Oops!", error.data.err, "error");
            })
        }

        $scope.allChecked = false;
        $scope.toggleAll = function () {
            $scope.allChecked = !$scope.allChecked;
            angular.forEach($scope.runs, function (run) {
                if($scope.list_filter(run)) run.checked = $scope.allChecked;
            });
        }

        $scope.selectAll = function () {
            angular.forEach($scope.runs, function (run) {
                if($scope.list_filter(run)) run.checked = true;
            });
        }

        $scope.removeSelectedRun = function () {
            var chk:string[] = [];
            angular.forEach($scope.runs, function (run) {
                if (run.checked) chk.push(run._id);
            });
            $scope.removeRun(chk.join(","));
        }

        $scope.removeRun = async function (runIds) {
            const {
                value: operation
            } = await swal({
                title: "Delete Run?",
                text: "Are you sure you want to remove the run?",
                type: "warning",
                showCancelButton: true,
                confirmButtonText: "Yes, delete it!",
                confirmButtonColor: "#ec6c62",
                input: 'text',
                inputPlaceholder: 'Enter "DELETE" here',
                inputValidator: (value) => {
                    return value != 'DELETE' && 'You need to type "DELETE" !'
                }
            })

            if (operation) {
                $http.delete(`/api/runs/${$scope.league.type}/${runIds}`).then(function (response) {
                    updateRunList()
                }, function (error: BrowserHttpError) {
                    console.log(error)
                })
            }
        }
        
        $scope.statusReset = async function (runIds) {
            const {
                value: operation
            } = await swal({
                title: "Reset Status?",
                text: "Are you sure you want to reset status?",
                type: "warning",
                showCancelButton: true,
                confirmButtonText: "Yes, reset it!",
                confirmButtonColor: "#ec6c62",
                input: 'text',
                inputPlaceholder: 'Enter "RESET" here',
                inputValidator: (value) => {
                    return value != 'RESET' && 'You need to write "RESET" !'
                }
            })

            if (operation) {
                $http.put(`/api/runs/${$scope.league.type}/${runIds}`,{status: 0}).then(function (response) {
                    updateRunList()
                }, function (error: BrowserHttpError) {
                    console.log(error)
                })
            }


        }

        $scope.editMode = false;
        let previousContents:AdminRun[] = [];
        $scope.toggleEdit = function(){
            $scope.editMode = !$scope.editMode;
            if ($scope.editMode) {
                // Copy previous contents
                previousContents = [];
            } else {
                let updates = [];
                for (let r of $scope.runs) {
                    let prvC = previousContents.find((c) => c._id == r._id);
                    console.log(prvC)
                    if (prvC == undefined || prvC.adjustment != r.adjustment) {
                        // Updated
                        updates.push(
                            {
                                _id: r._id,
                                adjustment: Number(r.adjustment)
                            }
                        );
                    }
                }

                if (updates.length > 0) {
                    $http.put(`/api/runs/${$scope.league.type}/bulk`, updates).then(function (response) {
                        updateRunList()
                    }, function (error: BrowserHttpError) {
                        console.log(error)
                    })
                }
            }
        }
        
        var showAllRounds = true
        var showAllFields = true
        var showAllTeams = true
        var showAllTeamCodes = true
        $scope.teamName = ""
        $scope.teamCode = ""

        $scope.$watch<Record<string,boolean>>('Rrounds', function (newValue, oldValue) {
            showAllRounds = true
            //console.log(newValue)
            for (let round in newValue) {
                if (newValue.hasOwnProperty(round)) {
                    if (newValue[round]) {
                        showAllRounds = false
                        return
                    }
                }
            }
        }, true)
        $scope.$watch<Record<string,boolean>>('Rfields', function (newValue, oldValue) {
            //console.log(newValue)
            showAllFields = true
            for (let field in newValue) {
                if (newValue.hasOwnProperty(field)) {
                    if (newValue[field]) {
                        showAllFields = false
                        return
                    }
                }
            }
        }, true)
        $scope.$watch('teamCode', function (newValue, oldValue) {
            if (newValue == '') showAllTeamCodes = true
            else showAllTeamCodes = false
            return
        }, true)
        $scope.$watch('teamName', function (newValue, oldValue) {
            if (newValue == '') showAllTeams = true
            else showAllTeams = false
            return
        }, true)

        $scope.list_filter = function (value, index, array) {
            return (showAllRounds || $scope.Rrounds[value.round.name]) &&
                (showAllFields || $scope.Rfields[value.field.name]) && (showAllTeams || ~value.team.name.indexOf($scope.teamName)) && (showAllTeamCodes || ~value.team.teamCode.indexOf($scope.teamCode))
        }
        
        function objectSort(object:Record<string,boolean>) {
        var sorted:Record<string,boolean> = {};
        var arr:string[] = [];
        for (const key in object) {
            if (object.hasOwnProperty(key)) {
                arr.push(key);
            }
        }
        arr.sort();

        for (var i = 0; i < arr.length; i++) {
            sorted[arr[i]] = object[arr[i]];
        }
        return sorted;
    }


        function updateRunList() {
            $http.get<AdminRun[]>(`/api/runs/${$scope.league.type}/competition/${competitionId}?normalized=true`).then(function (response) {
                var runs = response.data.filter(r => r.team && r.team.league == leagueId);
                for (let run of runs) {
                    if (!run.team) {
                        run.team = {_id:'',name:'',teamCode:'',country:'',league:'',document:{token:''}};
                    }
                }
                $scope.runs = runs;
                if (!$scope.Rrounds && !$scope.Rfields) {
                    var rounds:Record<string,boolean> = {}
                    var fields:Record<string,boolean> = {}
                    for (var i = 0; i < $scope.runs.length; i++) {
                        try {
                            var round = $scope.runs[i].round.name
                            if (!rounds.hasOwnProperty(round)) {
                                rounds[round] = false
                            }
                        } catch (e) {

                        }

                        try {
                            var field = $scope.runs[i].field.name

                            if (!fields.hasOwnProperty(field)) {
                                fields[field] = false
                            }
                        } catch (e) {

                        }
                    }

                    $scope.Rrounds = objectSort(rounds)
                    $scope.Rfields = objectSort(fields)
                }
                $scope.runsReadFinished = true;
                $('.loader').remove();
            })
        }

        $scope.go_sign = function (runid) {
            swal({
                title: "Go sign page?",
                text: "Are you sure you want to go sign page?  If you click 'GO', the signatures will remove.",
                type: "warning",
                showCancelButton: true,
                confirmButtonText: "GO!",
                confirmButtonColor: "#ec6c62"
            }).then((result) => {
                if (result.value) {
                    $scope.go(`/${$scope.league.type}/sign/${runid}`);
                }
            })
        }


        $scope.go_scoreSheet2 = function (runId) {
          window.open(`/api/runs/${$scope.league.type}/scoresheet2?run=${runId}&offset=${timeOffset}`,"_blank");
        };

        $scope.go_judge = function (runid) {
            swal({
                title: "Go judge page?",
                text: "Are you sure you want to go judge page?  If you click 'GO', the time and signatures will remove.",
                type: "warning",
                showCancelButton: true,
                confirmButtonText: "GO!",
                confirmButtonColor: "#ec6c62"
            }).then((result) => {
                if (result.value) {
                    $scope.go(`/${$scope.league.type}/judge/${runid}`);
                }
            })
        }

        $scope.go_input = function (runid) {
            $scope.go(`/${$scope.league.type}/input/${runid}`);
        }

        $scope.statusColor = function(status){
          switch(status){
            case 2:
                return "#81ecec";
            case 3:
              return "#fdcb6e";
            case 4:
              return "#ffadad";
            case 5:
              return "#f7ff94";
            case 6:
              return "#91ffb8";
            default:
              return "";
          }
        }

        $scope.go = function (path) {
            const separator = path.includes('?') ? '&' : '?';
            path = path + separator + 'return=' + encodeURIComponent(window.location.pathname);
            window.location.href = path;
        }

        $scope.format = "yyyy-MM-dd"

        $scope.startDateOptions = {
            showWeeks: false
        };

        var start = new Date(Date.now() + 1000 * 60 * 5)

        start.setMinutes(start.getMinutes() - start.getMinutes() % 5)
        start.setSeconds(0)
        start.setMilliseconds(0)


        $scope.startTime = start
        $scope.startDate = start

        $scope.startDatePopup = {
            opened: false
        }
        $scope.openStartDate = function () {
            $scope.startDatePopup.opened = true
        }
        $scope.updateStartTime = function () {
            $scope.startTime.setFullYear($scope.startDate.getFullYear())
            $scope.startTime.setMonth($scope.startDate.getMonth())
            $scope.startTime.setDate($scope.startDate.getDate())
            $scope.startTime.setSeconds(0)
            $scope.startTime.setMilliseconds(0)

            $scope.startDate.setHours($scope.startTime.getHours())
            $scope.startDate.setMinutes($scope.startTime.getMinutes())
            $scope.startDate.setSeconds(0)
            $scope.startDate.setMilliseconds(0)
        }


        var scoreSheetStart = new Date(Date.now())
        scoreSheetStart.setHours(0);
        scoreSheetStart.setMinutes(0)
        scoreSheetStart.setSeconds(0)
        scoreSheetStart.setMilliseconds(0)

        $scope.scoreSheetStartDateTime = scoreSheetStart

        $scope.scoreSheetStartDatePopup = {
          opened: false
        }
        $scope.openScoreSheetStartDate = function () {
          $scope.scoreSheetStartDatePopup.opened = true
        }

        var scoreSheetEnd = new Date(Date.now() + 1000 * 60 * 60 * 24)
        scoreSheetEnd.setHours(0);
        scoreSheetEnd.setMinutes(0)
        scoreSheetEnd.setSeconds(0)
        scoreSheetEnd.setMilliseconds(0)

        $scope.scoreSheetEndDateTime = scoreSheetEnd

        $scope.scoreSheetEndDatePopup = {
          opened: false
        }
        $scope.openScoreSheetEndDate = function () {
          $scope.scoreSheetEndDatePopup.opened = true
        };


        $scope.openScoreSheetModal = function () {
          var modalInstance = $uibModal.open({
            templateUrl: 'scoreSheetModal.html',
            controller: 'ScoreSheetModalController',
            size: 'md',
            resolve: {
              data: function () {
                return {
                  competitionId: $scope.competitionId,
                  league: $scope.league,
                  scoreSheetStartDateTime: $scope.scoreSheetStartDateTime,
                  scoreSheetEndDateTime: $scope.scoreSheetEndDateTime,
                  startDateOptions: $scope.startDateOptions
                };
              }
            }
          });

          modalInstance.result.then(function (result:{start:Date;end:Date}) {
            $scope.scoreSheetStartDateTime = result.start;
            $scope.scoreSheetEndDateTime = result.end;
            $scope.go_scoreSheetInTimeRange2();
          }, function () {
            // Cancelled
          });
        };

        $scope.go_scoreSheetInTimeRange2 = function () {
          window.open(`/api/runs/${$scope.league.type}/scoresheet2?competition=${$scope.competitionId}&startTime=${$scope.scoreSheetStartDateTime.getTime()}&endTime=${ $scope.scoreSheetEndDateTime.getTime()}&offset=${timeOffset}`, "_blank")
        };
        
        $scope.exportScheduleXlsx = function () {
            const filtered = $scope.runs
                .filter(r => $scope.list_filter(r))
                .sort((a, b) => Number(new Date(a.startTime)) - Number(new Date(b.startTime)));

            if (filtered.length === 0) return;

            // Unique fields sorted
            const fields = [...new Set(filtered.map(r => r.field.name))].sort();

            // Group runs by start time slot
            const slotMap = new Map<number,Record<string,AdminRun>>();
            filtered.forEach(r => {
                if (!slotMap.has(r.startTime)) slotMap.set(r.startTime, {});
                slotMap.get(r.startTime)![r.field.name] = r;
            });
            const allTimes = [...slotMap.keys()].sort((a, b) => Number(new Date(a)) - Number(new Date(b)));

            // Split time slots by calendar day → up to 2 side-by-side panels
            function dateKey(t:number) {
                const d = new Date(t);
                return `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
            }
            const dayMap = new Map<string,number[]>();
            allTimes.forEach(t => {
                const dk = dateKey(t);
                if (!dayMap.has(dk)) dayMap.set(dk, []);
                dayMap.get(dk)!.push(t);
            });
            const panels = [...dayMap.values()].slice(0, 2);

            // Detect typical slot interval (mode of inter-slot gaps) for break detection
            function typicalInterval(times:number[]) {
                if (times.length < 2) return Infinity;
                const freq:Record<number,number> = {};
                for (let i = 1; i < times.length; i++) {
                    const g = Number(new Date(times[i])) - Number(new Date(times[i - 1]));
                    freq[g] = (freq[g] || 0) + 1;
                }
                return parseInt(Object.entries(freq).sort((a, b) => b[1] - a[1])[0][0]);
            }

            function fmtTime(ms:number) {
                const d = new Date(ms);
                return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
            }

            // Build rows for one panel, inserting break rows at detected time gaps
            function buildRows(times:number[]) {
                const typical = typicalInterval(times);
                const rows:{time:string;cells:string[];isBreak:boolean;label?:string}[] = [];
                times.forEach((t, i) => {
                    const slot = slotMap.get(t)!;
                    rows.push({
                        time: fmtTime(new Date(t).getTime()),
                        cells: fields.map(f => {
                            const run = slot[f];
                            if (!run) return '';
                            return run.team.name;
                        }),
                        isBreak: false
                    });
                    if (i < times.length - 1) {
                        const gap = Number(new Date(times[i + 1])) - Number(new Date(t));
                        if (gap > typical * 1.4) {
                            const label = gap >= 3600000 ? 'Lunch Break' : 'Small Break';
                            rows.push({
                                time: fmtTime(new Date(t).getTime() + typical),
                                cells: fields.map(() => label),
                                isBreak: true,
                                label
                            });
                        }
                    }
                });
                return rows;
            }

            const panelRows = panels.map(buildRows);
            const numPanels = panelRows.length;
            const maxLen = Math.max(...panelRows.map(p => p.length));

            const workbook = new ExcelJS.Workbook();
            const sheet = workbook.addWorksheet('Schedule');

            // Column layout: [time, f1..fN] [gap] [time, f1..fN]
            const totalCols = numPanels > 1 ? 3 + 2 * fields.length : 1 + fields.length;
            sheet.getColumn(1).width = 8;
            fields.forEach((_, i) => { sheet.getColumn(2 + i).width = 18; });
            if (numPanels > 1) {
                sheet.getColumn(2 + fields.length).width = 3;
                sheet.getColumn(3 + fields.length).width = 8;
                fields.forEach((_, i) => { sheet.getColumn(4 + fields.length + i).width = 18; });
            }

            for (let i = 0; i < maxLen; i++) {
                const rowVals = new Array<string>(totalCols).fill('');

                if (panelRows[0] && panelRows[0][i]) {
                    const r = panelRows[0][i];
                    rowVals[0] = r.time;
                    r.cells.forEach((c, j) => { rowVals[1 + j] = c; });
                }
                if (panelRows[1] && panelRows[1][i]) {
                    const r = panelRows[1][i];
                    rowVals[2 + fields.length] = r.time;
                    r.cells.forEach((c, j) => { rowVals[3 + fields.length + j] = c; });
                }

                sheet.addRow(rowVals).alignment = { vertical: 'middle', horizontal: 'center' };
            }

            workbook.xlsx.writeBuffer().then(buffer => {
                const blob = new Blob([buffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
                const url = URL.createObjectURL(blob);
                const a = document.createElement('a');
                a.href = url;
                a.download = `schedule_${($scope.competition.name || 'export')}_${($scope.league.name || '')}.xlsx`.replace(/[^\w._-]/g, '_');
                a.click();
                URL.revokeObjectURL(url);
            });
        };

        $scope.total = function (lops) {
          let count = 0;
          for(let i=0,l=lops.length;i<l;i++){
            count += lops[i];
          }
          return count;
        }
}])
    .directive("runsReadFinished", ['$timeout', function ($timeout: angular.ITimeoutService) {
        return function (scope:angular.IScope & {$last:boolean}, element:JQuery, attrs:angular.IAttributes) {
            if (scope.$last) {
                $('.refine').css("visibility", "visible");
                $('.loader').remove();
            }
        }
    }]);

app.controller('ScoreSheetModalController', ['$scope', '$uibModalInstance', 'data', function ($scope: SheetModalScope, $uibModalInstance: angular.ui.bootstrap.IModalInstanceService, data:SheetDateSettings) {
  $scope.competitionId = data.competitionId;
  $scope.league = data.league;
  $scope.scoreSheetStartDateTime = data.scoreSheetStartDateTime;
  $scope.scoreSheetEndDateTime = data.scoreSheetEndDateTime;
  $scope.startDateOptions = data.startDateOptions;

  $scope.scoreSheetStartDatePopup = {
    opened: false
  }
  $scope.openScoreSheetStartDate = function () {
    $scope.scoreSheetStartDatePopup.opened = true
  }

  $scope.scoreSheetEndDatePopup = {
    opened: false
  }
  $scope.openScoreSheetEndDate = function () {
    $scope.scoreSheetEndDatePopup.opened = true
  };

  $scope.ok = function () {
    $uibModalInstance.close({
      start: $scope.scoreSheetStartDateTime,
      end: $scope.scoreSheetEndDateTime
    });
  };

  $scope.cancel = function () {
    $uibModalInstance.dismiss('cancel');
  };
}]);


$(window).on('beforeunload', function () {
    socket.emit('unsubscribe', 'competition/' + competitionId);
});

// Type-only file boundary; the asset builder retains classic-script globals.
export {};
