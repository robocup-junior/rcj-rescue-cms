declare const competitionId:string;declare const league:string;declare const isJudge:number;
declare const io:BrowserSocketFactory;
var app = angular.module("MazeCompetition", ['ngTouch','pascalprecht.translate', 'ngCookies','ngSanitize', 'ui.bootstrap']);
var socket:BrowserSocket;
app.controller("MazeCompetitionController", ['$scope', '$http', '$translate', function ($scope: CompetitionRunsScope, $http: angular.IHttpService, $translate: angular.translate.ITranslateService) {
        $scope.competitionId = competitionId
        $scope.isJudge = isJudge
        if (isJudge == 0) $scope.show_ended = true
        else $scope.show_ended = false
        var val_go_judge: string|undefined, val_no_judge: string|undefined;
        $translate('maze.competition.js.go_judge').then(function (val) {
            val_go_judge = val;
        }, function (translationId) {
            // = translationId;
        });
        $translate('maze.competition.js.no_judge').then(function (val) {
            val_no_judge = val;
        }, function (translationId) {
            // = translationId;
        });

        function updateTime() {
            $scope.curTime = new Date().getTime()
            setTimeout(updateTime, 1000 * 60)
        }
        updateTime()


        var showAllRounds = true
        var showAllFields = true
        var showAllTeams = true
        $scope.teamName = ""

        
        $http.get<CompetitionSummary>("/api/competitions/" + competitionId).then(function (response) {
            $scope.competition = response.data;
            $scope.rankingOpen = $scope.competition.leagues.reduce<Record<string,boolean>>((result, current) => {
                result[String(current.league)] = current.disclose;
                return result;
            }, {})

            $scope.rankingMode = $scope.competition.leagues.reduce<Record<string,string>>((result, current) => {
                result[String(current.league)] = current.mode;
                return result;
            }, {})
        })
        
        $http.get<LeagueSummary>("/api/competitions/leagues/" + league).then(function (response) {
            $scope.league = response.data
        })

        // Manual input is not prepared for the Entry 2026 rules, and is shown only where the
        // competition has it turned on
        $scope.manualInputEnabled = function () {
            if (!$scope.competition) return false;
            if ($scope.competition.manualInput !== true) return false;
            const leagueSetting = $scope.competition.leagues.find((l) => l.league == league);
            return !!leagueSetting && leagueSetting.rule != '2026E';
        };

        // launch socket.io
        socket = io(window.location.origin, {
            transports: ['websocket']
        });
        if (typeof competitionId !== 'undefined') {
            // (again on reconnecting: the server forgets the rooms of a lost connection)
            socket.on('connect', function () {
                socket.emit('subscribe', 'runs/maze/' + competitionId + '/status');
            });

            socket.on('MChanged', function () {
                $scope.update_list();
                $scope.$apply();
                //console.log($scope.runs);
                console.log("Updated view from socket.io");
            });
        }

        function objectSort(object: Record<string,boolean>) {
            var sorted: Record<string,boolean> = {};
            var arr = [];
            for (const key in object) {
                if (object.hasOwnProperty(key)) {
                    arr.push(key);
                }
            }
            arr.sort();
            //arr.reverse();

            for (var i = 0; i < arr.length; i++) {
                sorted[arr[i]] = object[arr[i]];
            }
            return sorted;
        }

        // The runs of the league, by the latest request only: one answered after a later one (the
        // ended runs shown or not, a run changed meanwhile) would put back what it had
        let listRequest = 0;
        $scope.update_list = function () {
            const request = ++listRequest;
            $http.get<PrintableRun[]>(`/api/runs/maze/competition/${competitionId}?populate=true&minimum=true&ended=${$scope.show_ended}`).then(function (response) {
                if (request != listRequest) return;
                var runs = response.data.filter(r => r.team!.league == league);

                for (let run of runs) {
                    if (!run.team) {
                        run.team = {
                            'name': ""
                        };
                    }
                }

                $scope.runs = runs;

                var rounds: Record<string,boolean> = {}
                var fields: Record<string,boolean> = {}
                for (var i = 0; i < runs.length; i++) {
                    try {
                        var round = runs[i].round!.name
                        if (!rounds.hasOwnProperty(round)) {
                            rounds[round] = false
                        }
                    } catch (e) {

                    }

                    try {
                        var field = runs[i].field!.name

                        if (!fields.hasOwnProperty(field)) {
                            fields[field] = false
                        }
                    } catch (e) {

                    }


                }
                $scope.rounds = objectSort(rounds)
                $scope.fields = objectSort(fields)
            });
        }

        $scope.$watch('rounds', function (newValue: Record<string,boolean>, oldValue: Record<string,boolean>) {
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
        $scope.$watch('fields', function (newValue: Record<string,boolean>, oldValue: Record<string,boolean>) {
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
        $scope.$watch('teamName', function (newValue: string, oldValue: string) {
            if (newValue == '') showAllTeams = true
            else showAllTeams = false
            return
        }, true)

        $scope.update_list()

        $scope.list_filter = function (value: PrintableRun, index: number, array: PrintableRun[]) {
            if (!value.field) {
                return (showAllRounds || $scope.rounds[value.round!.name]) && showAllFields && (~value.team!.name.indexOf($scope.teamName) || showAllTeams)
            }
            return (showAllRounds || $scope.rounds[value.round!.name]) &&
                (showAllFields || $scope.fields[value.field.name]) && (showAllTeams || ~value.team!.name.indexOf($scope.teamName))
        }


        $scope.go = function (path: string) {
            socket.emit('unsubscribe', 'runs/maze/' + competitionId + '/status');
            window.location.href = path
        }

        $scope.go_judge = function (path: string, team_name: string) {
            socket.emit('unsubscribe', 'runs/maze/' + competitionId + '/status');
            swal({
                title: team_name,
                text: val_go_judge,
                type: "warning",
                showCancelButton: true,
                confirmButtonText: "Yes",
            }).then((result) => {
                if (result.value) {
                    $scope.go(path);
                }
            })
        }

        $scope.no_judge = function () {
            swal("Oops!", val_no_judge, "error");
        }
    }])
    .directive("runsReadFinished", ['$timeout', function ($timeout: angular.ITimeoutService) {
        return function (scope: angular.IScope & {$last?:boolean}, element: angular.IAugmentedJQuery, attrs: angular.IAttributes) {
            if (scope.$last) {
                $('.refine').css("visibility", "visible");
                $('.loader').remove();
                $timeout(function () {
                    $('table.comp').exTableFilter({
                        filters: {
                            1: {
                                append: {
                                    to: 'div.filter-round',
                                    type: 'checkbox'
                                }
                            },
                            3: {
                                append: {
                                    to: 'div.filter-arena',
                                    type: 'checkbox'
                                }
                            }
                        }
                    });
                });
            }
        }
    }])


$(window).on('beforeunload', function () {
    socket.emit('unsubscribe', 'runs/maze/' + competitionId + '/status');
});

// Type-only file boundary; the asset builder retains classic-script globals.
export {};
