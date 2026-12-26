declare const competitionId:string;declare const io:BrowserSocketFactory;
var socket:BrowserSocket;var date:Date;
interface ClockRun {status:number;field:{_id:string};team:{teamCode:string;name:string}|null;teamCode?:string;teamName?:string}
interface ClockScope extends angular.IScope {competitionId:string;time:number;timeDep:number|string|undefined;runs:Record<string,ClockRun[]>;fields:NamedRecord[];range(n:number):number[]}
var app = angular.module("Clock", ['ngTouch','pascalprecht.translate', 'ngCookies']);
app.controller("ClockController", ['$scope', '$http', '$translate', '$timeout', function ($scope: ClockScope, $http: angular.IHttpService, $translate: angular.translate.ITranslateService, $timeout: angular.ITimeoutService) {
    $scope.competitionId = competitionId

    date = new Date();
    $scope.time = date.getTime();
    $scope.runs = {};
    $scope.timeDep = 0;
    var lr: ClockRun[]=[];
    var mr: ClockRun[]=[];
   
    function tick() {
        date = new Date();
        $scope.time = Number(date.getTime()) + Number($scope.timeDep);

        $timeout(tick, 200);
    }


    tick();
    
    $scope.range = function (n: number) {
        var arr: number[] = [];
        for (var i = 0; i < n; i++) {
            arr.push(i);
        }
        return arr;
    }
    
    // launch socket.io
    socket = io(window.location.origin, {
        transports: ['websocket']
    });
    if (typeof competitionId !== 'undefined') {
        // (again on reconnecting: the server forgets the rooms of a lost connection)
        socket.on('connect', function () {
            socket.emit('subscribe', 'runs/line/' + competitionId + '/status');
            socket.emit('subscribe', 'runs/maze/' + competitionId + '/status');
        });

        socket.on('LChanged', function (data) {
            update_line_list();
            $scope.$apply();
        });
        
        socket.on('MChanged', function (data) {
            update_maze_list();
            $scope.$apply();
        });
    }
    
    $http.get<NamedRecord[]>("/api/competitions/" + competitionId + "/fields").then(function (response) {
        $scope.fields = response.data
    })
    
    
    function update_line_list(){
        $http.get<ClockRun[]>(`/api/runs/line/competition/${competitionId}?populate=true&minimum=true&ended=true`).then(function (response) {
            lr = response.data
            $scope.runs={};
            for(let run of lr){
                if(run.status < 4){
                    if(!$scope.runs[run.field._id]) $scope.runs[run.field._id]=[];
                    try{
                        run.teamCode = run.team!.teamCode;
                        run.teamName = run.team!.name;
                        $scope.runs[run.field._id].push(run);
                    }
                    catch(e){
                        
                    }
                   
                }
            }
            for(let run of mr){
                if(run.status < 4){
                    if(!$scope.runs[run.field._id]) $scope.runs[run.field._id]=[];
                    try{
                        run.teamCode = run.team!.teamCode;
                        run.teamName = run.team!.name;
                        $scope.runs[run.field._id].push(run);
                    }
                    catch(e){
                        
                    }
                    
                }
            }
            

            
        });
    }
    
    function update_maze_list(){
        $http.get<ClockRun[]>(`/api/runs/maze/competition/${competitionId}?minimum=true&ended=true`).then(function (response) {
            mr = response.data
            $scope.runs={};
            for(let run of lr){
                if(run.status < 4){
                    if(!$scope.runs[run.field._id]) $scope.runs[run.field._id]=[];
                    try{
                        run.teamCode = run.team!.teamCode;
                        run.teamName = run.team!.name;
                        $scope.runs[run.field._id].push(run);
                    }
                    catch(e){
                        
                    }
                    
                }
            }
            for(let run of mr){
                if(run.status < 4){
                    if(!$scope.runs[run.field._id]) $scope.runs[run.field._id]=[];
                    try{
                        run.teamCode = run.team!.teamCode;
                        run.teamName = run.team!.name;
                        $scope.runs[run.field._id].push(run);
                    }
                    catch(e){
                        
                    }
                   
                }
            }
            
            

            
        });
    }
    
    update_line_list();
    update_maze_list();
}]);


$(window).on('beforeunload', function () {
    socket.emit('unsubscribe', 'runs/line/' + competitionId + '/status');
    socket.emit('unsubscribe', 'runs/maze/' + competitionId + '/status');
});
// Type-only file boundary; the asset builder retains classic-script globals.
export {};
